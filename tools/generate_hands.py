#!/usr/bin/env python3
"""牌姿ドリル用の問題を生成する。

必要なライブラリ:
    python3 -m pip install mahjong

実行:
    python3 tools/generate_hands.py
"""

from collections import Counter
import json
import random
from pathlib import Path

from mahjong.constants import EAST, NORTH, SOUTH, WEST
from mahjong.hand_calculating.hand import HandCalculator
from mahjong.hand_calculating.hand_config import HandConfig, OptionalRules
from mahjong.meld import Meld


SEED = 20261211
TARGET_HANDS = 800
OUTPUT_PATH = Path(__file__).resolve().parents[1] / "hands.js"

SUIT_BASES = (0, 9, 18)
WINDS = (EAST, SOUTH, WEST, NORTH)
OPTIONS = OptionalRules(has_open_tanyao=True)


def make_id_map(tiles_34):
    counts = Counter()
    ids = []
    for tile in tiles_34:
        copy = counts[tile]
        counts[tile] += 1
        if copy >= 4:
            raise ValueError("同じ牌が5枚以上あります")
        ids.append(tile * 4 + copy)
    return ids


def choose_meld(counts):
    """既存の手牌と重ならない面子を1つ返す。"""
    candidates = []
    for _ in range(100):
        if random.random() < 0.58:
            base = random.choice(SUIT_BASES)
            start = random.randint(0, 6)
            tiles = [base + start, base + start + 1, base + start + 2]
            kind = "sequence"
        else:
            tile = random.randrange(34)
            tiles = [tile, tile, tile]
            kind = "triplet"
        if all(counts[tile] < 4 for tile in tiles):
            # 同じ牌3枚を刻子にするときは、残り1枚以上必要
            needed = Counter(tiles)
            if all(counts[tile] + needed[tile] <= 4 for tile in needed):
                return kind, tiles
    return None


def build_random_structure():
    for _ in range(200):
        counts = Counter()
        groups = []
        for _ in range(4):
            selected = choose_meld(counts)
            if selected is None:
                break
            kind, tiles = selected
            groups.append({"kind": kind, "tiles": tiles, "opened": False})
            counts.update(tiles)
        else:
            pair_candidates = [
                tile for tile in range(34) if counts[tile] <= 2
            ]
            if not pair_candidates:
                continue
            pair = random.choice(pair_candidates)
            groups.append({"kind": "pair", "tiles": [pair, pair], "opened": False})
            return groups
    return None


def expected_total(han, fu, is_dealer, is_tsumo):
    if han >= 26:
        base = 8000 * (han // 13)
    elif han >= 13:
        base = 8000
    elif han >= 11:
        base = 6000
    elif han >= 8:
        base = 4000
    elif han >= 6:
        base = 3000
    elif han >= 5:
        base = 2000
    else:
        base = fu * 2 ** (han + 2)
        if base >= 2000:
            base = 2000

    def ceil100(value):
        return ((value + 99) // 100) * 100

    if is_tsumo:
        if is_dealer:
            return ceil100(base * 2) * 3
        return ceil100(base) * 2 + ceil100(base * 2)
    return ceil100(base * (6 if is_dealer else 4))


def evaluate_hand(groups, is_tsumo, is_riichi, is_ippatsu, seat_wind, round_wind,
                  dora_indicators, ura_indicators, forced_win_tile=None,
                  is_haitei=False, is_houtei=False):
    tiles_34 = [tile for group in groups for tile in group["tiles"]]
    ids = make_id_map(tiles_34)

    meld_objects = []
    open_positions = set()
    position = 0
    concealed_groups = []
    for group in groups:
        size = len(group["tiles"])
        group_ids = ids[position:position + size]
        if group["opened"]:
            open_positions.update(range(position, position + size))
            if group["kind"] == "sequence":
                meld_type = Meld.CHI
            elif group["kind"] == "triplet":
                meld_type = Meld.PON
            else:
                raise ValueError("鳴きにできない面子です")
            meld_objects.append(Meld(
                meld_type=meld_type,
                tiles=group_ids,
                opened=True,
                called_tile=group_ids[0],
            ))
        else:
            concealed_groups.append(group)
        position += size

    concealed_positions = [
        index for index in range(len(tiles_34)) if index not in open_positions
    ]
    if not concealed_positions:
        return None
    if forced_win_tile is not None:
        win_candidates = [
            index for index in concealed_positions
            if tiles_34[index] == forced_win_tile
        ]
        if not win_candidates:
            return None
        win_position = random.choice(win_candidates)
    else:
        win_position = random.choice(concealed_positions)
    win_tile = ids[win_position]

    config = HandConfig(
        is_tsumo=is_tsumo,
        is_riichi=is_riichi,
        is_ippatsu=is_ippatsu,
        is_haitei=is_haitei,
        is_houtei=is_houtei,
        player_wind=seat_wind,
        round_wind=round_wind,
        options=OPTIONS,
    )
    result = HandCalculator.estimate_hand_value(
        tiles=ids,
        win_tile=win_tile,
        melds=meld_objects,
        dora_indicators=[tile * 4 for tile in dora_indicators],
        ura_dora_indicators=[tile * 4 for tile in ura_indicators],
        config=config,
    )
    if result.error or not result.yaku:
        return None

    expected = expected_total(
        result.han,
        result.fu,
        is_dealer=seat_wind == EAST,
        is_tsumo=is_tsumo,
    )
    if result.cost["total"] != expected:
        raise ValueError(
            f"点数検証エラー: {result.han}翻 {result.fu}符 "
            f"{result.cost['total']} != {expected}"
        )

    yaku = []
    for item in result.yaku:
        han = item.han_closed
        if result.is_open_hand and item.han_open:
            han = item.han_open
        yaku.append({"name": item.name, "han": han})

    # 画面に表示する手牌。和了牌は最後に置き、位置も記録する。
    concealed = [tiles_34[index] for index in concealed_positions]
    win_tile_34 = tiles_34[win_position]
    concealed.remove(win_tile_34)
    concealed.sort()
    concealed.append(win_tile_34)

    open_melds = []
    for group in groups:
        if not group["opened"]:
            continue
        open_melds.append({
            "type": group["kind"],
            "tiles": sorted(group["tiles"]),
        })

    return {
        "concealed": concealed,
        "winIndex": len(concealed) - 1,
        "melds": open_melds,
        "winTile": win_tile_34,
        "isTsumo": is_tsumo,
        "isRiichi": is_riichi,
        "isIppatsu": is_ippatsu,
        "isHaitei": is_haitei,
        "isHoutei": is_houtei,
        "seatWind": seat_wind,
        "roundWind": round_wind,
        "doraIndicators": dora_indicators,
        "uraDoraIndicators": ura_indicators,
        "yaku": yaku,
        "han": result.han,
        "fu": result.fu,
        "fuDetails": [
            {"fu": detail["fu"], "reason": detail["reason"]}
            for detail in (result.fu_details or [])
        ],
        "isOpen": result.is_open_hand,
    }


def groups_from_melds(meld_tiles, pair_tiles):
    groups = []
    for tiles in meld_tiles:
        tiles = list(tiles)
        if len(set(tiles)) == 1:
            kind = "triplet"
        elif len(tiles) == 3 and max(tiles) - min(tiles) == 2:
            kind = "sequence"
        else:
            kind = "concealed"
        groups.append({"kind": kind, "tiles": tiles, "opened": False})
    groups.append({"kind": "pair", "tiles": list(pair_tiles), "opened": False})
    return groups


def fill_random_meld(counts):
    selected = choose_meld(counts)
    if selected is None:
        return None
    kind, tiles = selected
    counts.update(tiles)
    return {"kind": kind, "tiles": tiles, "opened": False}


def choose_pair(counts):
    candidates = [tile for tile in range(34) if counts[tile] <= 2]
    if not candidates:
        return None
    pair = random.choice(candidates)
    counts.update([pair, pair])
    return {"kind": "pair", "tiles": [pair, pair], "opened": False}


def build_chiitoitsu():
    return [
        {"kind": "pair", "tiles": [tile, tile], "opened": False}
        for tile in random.sample(range(34), 7)
    ]


def build_honroutou():
    types = [0, 8, 9, 17, 18, 26, 27, 28, 29, 30, 31, 32, 33]
    triplets = random.sample(types, 4)
    pair = random.choice([tile for tile in types if tile not in triplets])
    return groups_from_melds([[tile] * 3 for tile in triplets], [pair, pair])


def build_shosangen():
    dragons = [31, 32, 33]
    first, second, pair = random.sample(dragons, 3)
    groups = [
        {"kind": "triplet", "tiles": [first] * 3, "opened": False},
        {"kind": "triplet", "tiles": [second] * 3, "opened": False},
    ]
    counts = Counter({first: 3, second: 3, pair: 2})
    meld = fill_random_meld(counts)
    if meld is None:
        return None
    groups.append(meld)
    meld = fill_random_meld(counts)
    if meld is None:
        return None
    groups.append(meld)
    groups.append({"kind": "pair", "tiles": [pair, pair], "opened": False})
    return groups


def build_junchan():
    terminals = [0, 8, 9, 17, 18, 26]
    groups = []
    counts = Counter()
    base = random.choice(SUIT_BASES)
    start = random.choice([0, 6])
    sequence = [base + start, base + start + 1, base + start + 2]
    groups.append({"kind": "sequence", "tiles": sequence, "opened": False})
    counts.update(sequence)
    for _ in range(3):
        if random.random() < 0.55:
            base = random.choice(SUIT_BASES)
            start = random.choice([0, 6])
            tiles = [base + start, base + start + 1, base + start + 2]
            kind = "sequence"
        else:
            tiles = [random.choice(terminals)] * 3
            kind = "triplet"
        needed = Counter(tiles)
        if any(counts[tile] + needed[tile] > 4 for tile in needed):
            return None
        groups.append({"kind": kind, "tiles": tiles, "opened": False})
        counts.update(tiles)
    pair_candidates = [tile for tile in terminals if counts[tile] <= 2]
    if not pair_candidates:
        return None
    pair = random.choice(pair_candidates)
    groups.append({"kind": "pair", "tiles": [pair, pair], "opened": False})
    return groups


def build_sanshoku_doukou():
    rank = random.randrange(9)
    groups = []
    counts = Counter()
    for base in SUIT_BASES:
        tile = base + rank
        groups.append({"kind": "triplet", "tiles": [tile] * 3, "opened": False})
        counts[tile] += 3
    meld = fill_random_meld(counts)
    pair = choose_pair(counts)
    if meld is None or pair is None:
        return None
    groups.append(meld)
    groups.append(pair)
    return groups


def build_sanshoku_doujun():
    start = random.randrange(7)
    groups = []
    counts = Counter()
    for base in SUIT_BASES:
        tiles = [base + start, base + start + 1, base + start + 2]
        groups.append({"kind": "sequence", "tiles": tiles, "opened": False})
        counts.update(tiles)
    meld = fill_random_meld(counts)
    pair = choose_pair(counts)
    if meld is None or pair is None:
        return None
    groups.append(meld)
    groups.append(pair)
    return groups


def build_ittsu():
    base = random.choice(SUIT_BASES)
    groups = [
        {"kind": "sequence", "tiles": [base, base + 1, base + 2], "opened": False},
        {"kind": "sequence", "tiles": [base + 3, base + 4, base + 5], "opened": False},
        {"kind": "sequence", "tiles": [base + 6, base + 7, base + 8], "opened": False},
    ]
    counts = Counter()
    for group in groups:
        counts.update(group["tiles"])
    meld = fill_random_meld(counts)
    pair = choose_pair(counts)
    if meld is None or pair is None:
        return None
    groups.append(meld)
    groups.append(pair)
    return groups


def build_ryanpeiko():
    for _ in range(100):
        base1, start1 = random.choice(SUIT_BASES), random.randrange(7)
        base2, start2 = random.choice(SUIT_BASES), random.randrange(7)
        seq1 = [base1 + start1, base1 + start1 + 1, base1 + start1 + 2]
        seq2 = [base2 + start2, base2 + start2 + 1, base2 + start2 + 2]
        counts = Counter(seq1 * 2 + seq2 * 2)
        if any(count > 4 for count in counts.values()):
            continue
        pair = choose_pair(counts)
        if pair is None:
            continue
        return groups_from_melds([seq1, seq1, seq2, seq2], pair["tiles"])
    return None


def build_suuankou(tanki=False):
    triplet_types = random.sample(range(34), 4)
    pair = random.choice([tile for tile in range(34) if tile not in triplet_types])
    groups = groups_from_melds(
        [[tile] * 3 for tile in triplet_types],
        [pair, pair],
    )
    return groups, (pair if tanki else None)


def build_kokushi():
    types = [0, 8, 9, 17, 18, 26, 27, 28, 29, 30, 31, 32, 33]
    pair = random.choice(types)
    tiles = types + [pair]
    return [{"kind": "concealed", "tiles": tiles, "opened": False}], None


def build_tsuisou():
    honors = [27, 28, 29, 30, 31, 32, 33]
    triplets = random.sample(honors, 4)
    pair = random.choice([tile for tile in honors if tile not in triplets])
    return groups_from_melds([[tile] * 3 for tile in triplets], [pair, pair])


def build_chinroutou():
    terminals = [0, 8, 9, 17, 18, 26]
    triplets = random.sample(terminals, 4)
    pair = random.choice([tile for tile in terminals if tile not in triplets])
    return groups_from_melds([[tile] * 3 for tile in triplets], [pair, pair])


def build_daisangen():
    groups = [
        {"kind": "triplet", "tiles": [tile] * 3, "opened": False}
        for tile in (31, 32, 33)
    ]
    counts = Counter({31: 3, 32: 3, 33: 3})
    meld = fill_random_meld(counts)
    if meld is None:
        return None
    pair = choose_pair(counts)
    if pair is None:
        return None
    groups.append(meld)
    groups.append(pair)
    return groups


def build_chuuren():
    base = random.choice(SUIT_BASES)
    tiles = [base + value for value in [0, 0, 0, 1, 2, 3, 4, 5, 6, 7, 8, 8, 8]]
    tiles.append(base + random.randrange(9))
    return [{"kind": "concealed", "tiles": tiles, "opened": False}], None


def build_shosuushi():
    winds = [27, 28, 29, 30]
    triplet_winds = random.sample(winds, 3)
    pair = next(tile for tile in winds if tile not in triplet_winds)
    groups = [
        {"kind": "triplet", "tiles": [tile] * 3, "opened": False}
        for tile in triplet_winds
    ]
    counts = Counter({tile: 3 for tile in triplet_winds})
    counts[pair] = 2
    meld = fill_random_meld(counts)
    if meld is None:
        return None
    groups.append(meld)
    groups.append({"kind": "pair", "tiles": [pair, pair], "opened": False})
    return groups


def build_daisuushi():
    winds = [27, 28, 29, 30]
    groups = [
        {"kind": "triplet", "tiles": [tile] * 3, "opened": False}
        for tile in winds
    ]
    pair = random.choice([tile for tile in range(34) if tile not in winds])
    groups.append({"kind": "pair", "tiles": [pair, pair], "opened": False})
    return groups


def build_ryuuiisou():
    green = [19, 20, 21, 23, 25, 32]
    triplets = random.sample(green, 4)
    pair = random.choice([tile for tile in green if tile not in triplets])
    return groups_from_melds([[tile] * 3 for tile in triplets], [pair, pair])


def add_targeted_hand(hands, groups, required_yaku, allow_open=False,
                      force_tsumo=None, force_riichi=False,
                      forced_win_tile=None, is_haitei=False, is_houtei=False):
    if groups is None:
        return False

    if allow_open and random.random() < 0.45:
        candidates = [
            index for index, group in enumerate(groups[:4])
            if group["kind"] in ("sequence", "triplet")
        ]
        if candidates:
            for index in random.sample(
                candidates, min(len(candidates), random.choice([1, 1, 2]))
            ):
                groups[index]["opened"] = True

    is_open = any(group["opened"] for group in groups)
    is_tsumo = force_tsumo if force_tsumo is not None else random.random() < 0.48
    is_riichi = force_riichi or (not is_open and random.random() < 0.34)
    is_ippatsu = is_riichi and random.random() < 0.18
    dora_indicators = [
        random.randrange(34) for _ in range(random.choice([0, 1, 1, 1, 2]))
    ]
    ura_indicators = (
        [random.randrange(34) for _ in range(random.choice([0, 1, 1, 2]))]
        if is_riichi else []
    )

    hand = evaluate_hand(
        groups=groups,
        is_tsumo=is_tsumo,
        is_riichi=is_riichi,
        is_ippatsu=is_ippatsu,
        seat_wind=random.choice(WINDS),
        round_wind=random.choice(WINDS),
        dora_indicators=dora_indicators,
        ura_indicators=ura_indicators,
        forced_win_tile=forced_win_tile,
        is_haitei=is_haitei,
        is_houtei=is_houtei,
    )
    if hand is None:
        return False
    if required_yaku and not any(
        item["name"] == required_yaku for item in hand["yaku"]
    ):
        return False
    hands.append(hand)
    return True


def add_targeted_hands(hands):
    targets = [
        (build_chiitoitsu, "Chiitoitsu", 30, {"allow_open": False}),
        (build_honroutou, "Honroutou", 20, {"allow_open": True}),
        (build_shosangen, "Shou Sangen", 15, {"allow_open": True}),
        (build_junchan, "Junchan", 20, {"allow_open": True}),
        (build_sanshoku_doukou, "Sanshoku Doukou", 20, {"allow_open": True}),
        (build_sanshoku_doujun, "Sanshoku Doujun", 20, {"allow_open": True}),
        (build_ittsu, "Ittsu", 20, {"allow_open": True}),
        (build_ryanpeiko, "Ryanpeikou", 15, {"allow_open": False}),
        (build_suuankou, "Suu Ankou", 10, {"allow_open": False, "force_tsumo": True}),
        (lambda: build_suuankou(tanki=True), "Suu Ankou Tanki", 10, {"allow_open": False}),
        (build_kokushi, "Kokushi Musou", 8, {"allow_open": False}),
        (build_tsuisou, "Tsuu Iisou", 8, {"allow_open": False}),
        (build_chinroutou, "Chinroutou", 8, {"allow_open": False}),
        (build_daisangen, "Daisangen", 8, {"allow_open": False}),
        (build_chuuren, "Chuuren Poutou", 8, {"allow_open": False}),
        (build_shosuushi, "Shousuushii", 8, {"allow_open": False}),
        (build_daisuushi, "Dai Suushii", 8, {"allow_open": False}),
        (build_ryuuiisou, "Ryuuiisou", 8, {"allow_open": False}),
        (build_random_structure, "Haitei Raoyue", 10, {"force_tsumo": True, "is_haitei": True}),
        (build_random_structure, "Houtei Raoyui", 10, {"force_tsumo": False, "is_houtei": True}),
    ]

    for builder, yaku_name, target, kwargs in targets:
        added = 0
        attempts = 0
        while added < target and attempts < target * 200:
            attempts += 1
            result = builder()
            if result is None:
                continue
            forced_win_tile = None
            if isinstance(result, tuple):
                groups, forced_win_tile = result
            else:
                groups = result
            if add_targeted_hand(
                hands,
                groups,
                yaku_name,
                forced_win_tile=forced_win_tile,
                **kwargs,
            ):
                added += 1
        print(f"  {yaku_name}: {added}問")


def generate():
    random.seed(SEED)
    hands = []
    seen = set()
    attempts = 0

    while len(hands) < TARGET_HANDS and attempts < TARGET_HANDS * 100:
        attempts += 1
        groups = build_random_structure()
        if groups is None:
            continue

        # 1〜2面子の鳴きをランダムに入れる。鳴きは槓子にしない。
        if random.random() < 0.32:
            open_count = random.choice([1, 1, 1, 2])
            open_indices = random.sample(range(4), open_count)
            for index in open_indices:
                groups[index]["opened"] = True

        is_open = any(group["opened"] for group in groups)
        is_tsumo = random.random() < 0.48
        is_riichi = not is_open and random.random() < 0.34
        is_ippatsu = is_riichi and random.random() < 0.18
        is_haitei = is_tsumo and random.random() < 0.08
        is_houtei = not is_tsumo and random.random() < 0.08
        dora_indicators = [
            random.randrange(34) for _ in range(random.choice([0, 1, 1, 1, 2]))
        ]
        ura_indicators = (
            [random.randrange(34) for _ in range(random.choice([0, 1, 1, 2]))]
            if is_riichi else []
        )

        hand = evaluate_hand(
            groups=groups,
            is_tsumo=is_tsumo,
            is_riichi=is_riichi,
            is_ippatsu=is_ippatsu,
            seat_wind=random.choice(WINDS),
            round_wind=random.choice(WINDS),
            dora_indicators=dora_indicators,
            ura_indicators=ura_indicators,
            is_haitei=is_haitei,
            is_houtei=is_houtei,
        )
        if hand is None:
            continue

        signature = (
            tuple(sorted(hand["concealed"])),
            tuple((m["type"], tuple(m["tiles"])) for m in hand["melds"]),
            hand["winTile"],
            hand["isTsumo"],
            hand["isRiichi"],
            hand["isIppatsu"],
            hand["seatWind"],
            hand["roundWind"],
            tuple(hand["doraIndicators"]),
            tuple(hand["uraDoraIndicators"]),
        )
        if signature in seen:
            continue
        seen.add(signature)
        hand["id"] = f"hand-{len(hands) + 1:04d}"
        hands.append(hand)

    return hands


def main():
    hands = generate()
    print("追加の役を収録:")
    add_targeted_hands(hands)

    unique_hands = []
    seen = set()
    for hand in hands:
        signature = (
            tuple(sorted(hand["concealed"])),
            tuple((m["type"], tuple(m["tiles"])) for m in hand["melds"]),
            hand["winTile"],
            hand["isTsumo"],
            hand["isRiichi"],
            hand["isIppatsu"],
            hand["seatWind"],
            hand["roundWind"],
            tuple(hand["doraIndicators"]),
            tuple(hand["uraDoraIndicators"]),
        )
        if signature in seen:
            continue
        seen.add(signature)
        hand["id"] = f"hand-{len(unique_hands) + 1:04d}"
        unique_hands.append(hand)
    hands = unique_hands

    payload = json.dumps(hands, ensure_ascii=False, separators=(",", ":"))
    OUTPUT_PATH.write_text(
        "window.MahjongHands = " + payload + ";\n",
        encoding="utf-8",
    )
    print(f"{len(hands)}問を {OUTPUT_PATH} に書き出しました")

    yaku_counts = Counter()
    for hand in hands:
        for item in hand["yaku"]:
            yaku_counts[item["name"]] += 1
    print("役の種類:", len(yaku_counts))
    for name, count in yaku_counts.most_common():
        print(f"  {name}: {count}")


if __name__ == "__main__":
    main()