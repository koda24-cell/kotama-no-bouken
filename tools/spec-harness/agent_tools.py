"""Small deterministic helpers for evidence-driven tasks. No network or eval."""
import argparse
from datetime import date, datetime, timedelta, timezone
from decimal import Decimal, localcontext
import json
import re


def now(offset):
    match = re.fullmatch(r"([+-])(\d{2}):(\d{2})", offset)
    if not match:
        raise ValueError("offset must be +/-HH:MM")
    hours, minutes = int(match[2]), int(match[3])
    if hours > 14 or minutes > 59 or (hours == 14 and minutes):
        raise ValueError("offset outside supported range")
    delta = timedelta(hours=hours, minutes=minutes)
    zone = timezone(delta if match[1] == "+" else -delta)
    return {"now": datetime.now(zone).isoformat(timespec="seconds"), "offset": offset}


def birthday(birth, today):
    for label, value in (("birth", birth), ("today", today)):
        if not re.fullmatch(r"\d{4}-\d{2}-\d{2}", value):
            raise ValueError(f"{label} must be YYYY-MM-DD including the year (got {value!r})")
    birth, today = date.fromisoformat(birth), date.fromisoformat(today)
    if birth > today:
        raise ValueError("birth date is in the future")
    if (birth.month, birth.day) == (2, 29):
        raise ValueError("February 29 requires an explicit celebration policy")
    candidate = birth.replace(year=today.year)
    if candidate <= today:
        candidate = candidate.replace(year=today.year + 1)
    return {"next_birthday": candidate.isoformat(), "age": candidate.year - birth.year,
            "as_of": today.isoformat(), "policy": "strictly after today"}


def multiply(quantity, unit_price):
    if not re.fullmatch(r"[0-9]{1,18}", quantity):
        raise ValueError("quantity must be a nonnegative integer (up to 18 digits)")
    if not re.fullmatch(r"[0-9]{1,18}(?:\.[0-9]{1,12})?", unit_price):
        raise ValueError("unit price must be a nonnegative finite decimal")
    with localcontext() as ctx:
        ctx.prec = 60
        total = Decimal(quantity) * Decimal(unit_price)
    return {"quantity": int(quantity), "unit_price": unit_price, "total": format(total, "f")}


def packs(quantity, pack_size, unit_price=None):
    for label, value in (("quantity", quantity), ("pack size", pack_size)):
        if not re.fullmatch(r"[0-9]{1,18}", value):
            raise ValueError(f"{label} must be a nonnegative integer (up to 18 digits)")
    if int(pack_size) == 0:
        raise ValueError("pack size must be at least 1")
    count = -(-int(quantity) // int(pack_size))
    result = {"quantity": int(quantity), "pack_size": int(pack_size), "packs": count}
    if unit_price is not None:
        priced = multiply(str(count), unit_price)
        result.update(unit_price=priced["unit_price"], total=priced["total"])
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    sub = parser.add_subparsers(dest="command", required=True)
    clock = sub.add_parser("now")
    clock.add_argument("--offset", default="+00:00")
    bday = sub.add_parser("birthday")
    bday.add_argument("--birth", required=True)
    bday.add_argument("--today", required=True)
    calc = sub.add_parser("multiply")
    calc.add_argument("--quantity", required=True)
    calc.add_argument("--unit-price", required=True)
    pack = sub.add_parser("packs")
    pack.add_argument("--quantity", required=True)
    pack.add_argument("--pack-size", required=True)
    pack.add_argument("--unit-price")
    args = parser.parse_args()
    try:
        if args.command == "now":
            result = now(args.offset)
        elif args.command == "birthday":
            result = birthday(args.birth, args.today)
        elif args.command == "packs":
            result = packs(args.quantity, args.pack_size, args.unit_price)
        else:
            result = multiply(args.quantity, args.unit_price)
    except (ValueError, OverflowError) as exc:
        parser.error(str(exc))
    print(json.dumps(result, ensure_ascii=False))


if __name__ == "__main__":
    main()
