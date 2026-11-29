"""Independent numeric checks for the NAT-IE Quantitative authoring set.

Each entry recomputes the keyed answer from the stem's numbers. Run:
    python3 scraper/check_nat_quantitative.py
"""
import math
from fractions import Fraction as F

checks = {
    "15 percent of 240": (0.15 * 240, 36),
    "25% off 800": (800 - 0.25 * 800, 600),
    "+20% then -20%": (round(1.2 * 0.8, 4), 0.96),
    "1200 split 3:5 larger": (1200 * 5 / 8, 750),
    "avg of 4 after removing 8": ((5 * 12 - 8) / 4, 13),
    "150 km / 2.5 h": (150 / 2.5, 60),
    "360 km / 90 km/h": (360 / 90, 4),
    "SI 5000 8% 3y": (5000 * 0.08 * 3, 1200),
    "CI 10000 10% 2y": (round(10000 * 1.1 ** 2 - 10000, 2), 2100),
    "profit 400->500 %": (100 / 400 * 100, 25),
    "cost for 10% loss sold 900": (900 / 0.9, 1000),
    "work 12 and 6 days": (1 / (F(1, 12) + F(1, 6)), 4),
    "tank 6h fill 12h drain": (1 / (F(1, 6) - F(1, 12)), 12),
    "average speed 60/40": (2 * 60 * 40 / (60 + 40), 48),
    "45 of 180 %": (45 / 180 * 100, 25),
    "water added 10 L 40% -> 25%": (10 * 0.4 / 0.25 - 10, 6),
    "hcf 36 48": (math.gcd(36, 48), 12),
    "lcm 12 18": (12 * 18 // math.gcd(12, 18), 36),
    "3/4 + 5/6": (F(3, 4) + F(5, 6), F(19, 12)),
    "2^10 mod 7": (pow(2, 10, 7), 2),
    "series 2,5,10,17,26 next": (6 ** 2 + 1, 37),
    "population 20000 +5% x2": (round(20000 * 1.05 ** 2, 2), 22050),
    "8 workers 15 days -> 10 workers": (8 * 15 / 10, 12),
    "mean of 1..10": (sum(range(1, 11)) / 10, 5.5),
    "train 200 m in 10 s km/h": (200 / 10 * 3.6, 72),
    "girls in 3:2 class of 40": (40 * 2 / 5, 16),
    "3x-7=11": ((11 + 7) / 3, 6),
    "x+1/x=3 -> x^2+1/x^2": (3 ** 2 - 2, 7),
    "x^2-5x+6 roots": (sorted(r for r in range(-10, 11) if r * r - 5 * r + 6 == 0), [2, 3]),
    "x+y=10,x-y=4 -> x": ((10 + 4) / 2, 7),
    "a+b=7, ab=12 -> a^2+b^2": (7 ** 2 - 2 * 12, 25),
    "2x-3<7 boundary": ((7 + 3) / 2, 5),
    "consecutive sum 41 larger": ((41 - 1) / 2 + 1, 21),
    "2^(x+1)=32": (math.log2(32) - 1, 4),
    "diag 12x5": (math.hypot(12, 5), 13),
    "third angle": (180 - 50 - 60, 70),
    "circumference r=7 pi=22/7": (2 * F(22, 7) * 7, 44),
    "triangle 10x6": (0.5 * 10 * 6, 30),
    "square diag 10 sqrt2 area": (round((10 * math.sqrt(2) / math.sqrt(2)) ** 2, 6), 100),
    "hexagon interior sum": ((6 - 2) * 180, 720),
}
bad = [(name, got, want) for name, (got, want) in checks.items() if got != want and not (isinstance(got, float) and abs(got - float(want)) < 1e-9)]
print(f"{len(checks)} checks, {len(bad)} failed")
for name, got, want in bad:
    print(f"  FAIL {name}: got {got!r}, expected {want!r}")
raise SystemExit(1 if bad else 0)
