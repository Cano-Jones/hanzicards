"""Virtual-student simulation to compare ways of choosing the next card.

The student forgets following a *power law* (different from the exponential used by strategy C, so the
test is not circular) and every card has its own difficulty. All strategies get the same study budget.
Run:  python scripts/simulate_scheduling.py
"""
from __future__ import annotations

import math
import sys

import numpy as np

N_CARDS = 82
DAYS, PER_DAY = 30, 40


# ───────────── The virtual student (ground truth) ─────────────
class Student:
    def __init__(self, rng):
        self.rng = rng
        self.diff = rng.lognormal(0.0, 0.45, N_CARDS)        # >1 = harder card
        self.S = np.zeros(N_CARDS)                           # true stability (days); 0 = never seen
        self.last = np.full(N_CARDS, -1e9)

    def p_recall(self, i, now):
        if self.S[i] == 0:
            return 0.25                                      # lucky guess on a card never seen
        return (1 + (now - self.last[i]) / (9 * self.S[i])) ** -1

    def true_p(self, now):                                   # real memory of the whole deck
        seen = self.S > 0
        p = np.where(seen, (1 + (now - self.last) / (9 * np.where(seen, self.S, 1))) ** -1, 0.0)
        return p

    def answer(self, i, now):
        p = self.p_recall(i, now)
        ok = self.rng.random() < p
        if self.S[i] == 0:
            self.S[i] = 1.2 / self.diff[i]
        elif ok:
            gain = 1.15 + 2.2 * (1 - p) ** 0.9               # spacing effect: forgotten-but-recalled grows most
            self.S[i] *= 1 + (gain - 1) / self.diff[i]
        else:
            self.S[i] = max(0.3, self.S[i] * 0.45)
        self.last[i] = now
        return ok, p


# ───────────── Strategies ─────────────
class Base:
    avoid = 2
    def __init__(self, rng):
        self.rng, self.recent = rng, []
    def choose(self, w):
        w = np.array(w, float)
        for i in self.recent[-self.avoid:]:
            w[i] = 0
        if w.sum() <= 0:
            w = np.ones(N_CARDS)
        i = int(self.rng.choice(N_CARDS, p=w / w.sum()))
        self.recent.append(i)
        return i


class Uniform(Base):
    name = "Al azar (sin criterio)"
    def pick(self, now): return self.choose(np.ones(N_CARDS))
    def feed(self, i, ok, now): pass


class Current(Base):
    name = "Actual de la app (pesos x0,6 / x2+0,5)"
    def __init__(self, rng):
        super().__init__(rng); self.w = np.full(N_CARDS, 2.0)
    def pick(self, now): return self.choose(self.w)
    def feed(self, i, ok, now):
        self.w[i] = max(self.w[i] * 0.6, 0.15) if ok else min(self.w[i] * 2 + 0.5, 20)


class FormulaA(Base):
    def __init__(self, rng, window=10, h=1.0, w_new=1.0):
        super().__init__(rng)
        self.window, self.h, self.w_new = window, h, w_new
        self.hist = [[] for _ in range(N_CARDS)]; self.last = np.zeros(N_CARDS)
        self.ok = np.zeros(N_CARDS); self.ko = np.zeros(N_CARDS); self.seen = np.zeros(N_CARDS, bool)
        self.name = f"A: ((fallos+1)/(aciertos+1))·t/(t+{h:g}), ult. {window}"
    def pick(self, now):
        t = np.maximum(now - self.last, 0)
        w = (self.ko + 1) / (self.ok + 1) * t / (t + self.h)
        return self.choose(np.where(self.seen, w + 1e-3, self.w_new))
    def feed(self, i, ok, now):
        self.hist[i].append(ok); h = self.hist[i][-self.window:]
        self.ok[i] = sum(h); self.ko[i] = len(h) - sum(h); self.last[i] = now; self.seen[i] = True


class Hybrid(Base):
    def __init__(self, rng, gamma=2.0, grow=(1.3, 1.7), fail=0.4, w_new=0.7, floor=0.02):
        super().__init__(rng)
        self.gamma, self.grow, self.fail, self.w_new, self.floor = gamma, grow, fail, w_new, floor
        self.S = np.zeros(N_CARDS); self.last = np.zeros(N_CARDS)
        self.name = f"C: híbrido (γ={gamma:g}, fallo×{fail:g}, crec.{grow[0]:g}+{grow[1]:g}·(1−R))"
    def R(self, i, now): return 2 ** (-(now - self.last[i]) / self.S[i])
    def pick(self, now):
        R = 2 ** (-(now - self.last) / np.where(self.S > 0, self.S, 1))
        return self.choose(np.where(self.S == 0, self.w_new, np.maximum((1 - R) ** self.gamma, self.floor)))
    def feed(self, i, ok, now):
        if self.S[i] == 0:
            self.S[i] = 1.0 if ok else 0.5
        elif ok:
            self.S[i] *= self.grow[0] + self.grow[1] * (1 - self.R(i, now))
        else:
            self.S[i] = max(0.5, self.S[i] * self.fail)
        self.last[i] = now


class SM2Infinite(Base):
    name = "B: calendario SM-2 ligero, flujo infinito"
    def __init__(self, rng):
        super().__init__(rng)
        self.reps = np.zeros(N_CARDS, int); self.ef = np.full(N_CARDS, 2.5); self.itv = np.zeros(N_CARDS)
        self.due = np.full(N_CARDS, np.inf); self.last = np.full(N_CARDS, -1e9); self.n = 0
    def pick(self, now):
        self.n += 1
        ok = np.ones(N_CARDS, bool); ok[self.recent[-self.avoid:]] = False
        due = np.where(ok & (self.due <= now))[0]; new = np.where(ok & np.isinf(self.due))[0]
        if len(new) and (self.n % 4 == 0 or not len(due)):
            i = int(self.rng.choice(new))
        elif len(due):
            i = int(due[np.argmin(self.due[due])])
        else:
            c = np.where(ok & np.isfinite(self.due))[0]
            i = int(c[np.argmin(self.due[c])]) if len(c) else int(self.rng.integers(N_CARDS))
        self.recent.append(i); return i
    def feed(self, i, ok, now):
        early = self.due[i] > now
        if ok and early and self.due[i] < np.inf:
            return                                          # an early hit does not move the calendar
        if ok:
            elapsed = max(now - self.last[i], 1.0) if self.last[i] > -1e8 else 1.0
            base = self.itv[i] + max(0.0, elapsed - self.itv[i]) / 2
            self.itv[i] = 1 if self.reps[i] == 0 else 3 if self.reps[i] == 1 else round(base * self.ef[i])
            self.reps[i] += 1; self.ef[i] = min(2.5, self.ef[i] + 0.05)
        else:
            self.reps[i] = 0; self.itv[i] = 1; self.ef[i] = max(1.3, self.ef[i] - 0.2)
        self.last[i] = now; self.due[i] = now + self.itv[i]


# ───────────── Scenarios ─────────────
def study_days(kind, days, rng):
    if kind == "diario":
        return list(range(days))
    if kind == "irregular":                                 # about half of the days
        return [d for d in range(days) if rng.random() < 0.5]
    if kind == "rachas":                                    # 5 days on, 8 days off
        return [d for d in range(days) if d % 13 < 5]
    raise ValueError(kind)


def run(make, kind, seed, days=None, per_day=None, idle=14):
    days, per_day = days or DAYS, per_day or PER_DAY
    rng = np.random.default_rng(seed)
    st = Student(np.random.default_rng(seed + 10_000))
    s = make(np.random.default_rng(seed + 20_000))
    reviews = fails = wasted = 0
    for d in study_days(kind, days, rng):
        for k in range(per_day):
            now = d + 0.4 + k * 0.0003                      # a session is a few minutes
            i = s.pick(now)
            ok, p = st.answer(i, now)
            s.feed(i, ok, now)
            reviews += 1; fails += (not ok); wasted += (p > 0.9)
    end = days
    seen = st.S > 0
    return dict(ret_end=st.true_p(end)[seen].mean() if seen.any() else 0, ret_idle=(st.true_p(end + idle) > 0.8).mean(),
                known=(st.true_p(end) > 0.8).mean(), seen=seen.mean(),
                reviews=reviews, fails=fails / max(reviews, 1), wasted=wasted / max(reviews, 1))


def table(makers, kind, seeds):
    print(f"\n── {N_CARDS} cartas · {kind} · {PER_DAY} respuestas por día de estudio · {DAYS} días ──")
    print(f"{'estrategia':58s} {'sabidas':>8s} {'sabidas':>9s} {'vistas':>6s} {'recuerdo':>8s} {'fallos':>7s} {'repasos':>8s}")
    print(f"{'':58s} {'(≥80 %)':>8s} {'+14d sin':>9s} {'':>6s} {'vistas':>8s} {'':>7s} {'inútiles':>8s}")
    for make in makers:
        r = [run(make, kind, s) for s in seeds]
        m = lambda k: np.mean([x[k] for x in r])
        name = make(np.random.default_rng(0)).name
        print(f"{name:58s} {100*m('known'):7.0f}% {100*m('ret_idle'):8.0f}% {100*m('seen'):5.0f}% {100*m('ret_end'):7.0f}% {100*m('fails'):6.0f}% {100*m('wasted'):7.0f}%")


if __name__ == "__main__":
    seeds = range(int(sys.argv[1]) if len(sys.argv) > 1 else 40)
    if len(sys.argv) > 4:
        N_CARDS, DAYS, PER_DAY = int(sys.argv[2]), int(sys.argv[3]), int(sys.argv[4])
    makers = [Uniform, Current, lambda r: FormulaA(r), lambda r: Hybrid(r), SM2Infinite]
    for kind in ("diario", "irregular", "rachas"):
        table(makers, kind, seeds)
