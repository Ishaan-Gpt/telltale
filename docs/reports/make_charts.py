"""Charts for the README, drawn only from committed benchmark data.
Run from the repo root: python3 docs/reports/make_charts.py
Sources: bench/held-out/results.json, bench/results.json, site/src/data.json
"""
import json
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.ticker import FuncFormatter

BG, FG, AMBER, GREY = "#171014", "#f2eef4", "#ffa51f", "#8d8592"
plt.rcParams.update({
    "figure.facecolor": BG, "axes.facecolor": BG, "savefig.facecolor": BG,
    "text.color": FG, "axes.edgecolor": GREY, "axes.labelcolor": FG,
    "xtick.color": FG, "ytick.color": FG, "font.size": 11,
})

held = json.load(open("bench/held-out/results.json"))["summary"]
site = json.load(open("site/src/data.json"))

# 1. False alarms and precision, held out
fig, axes = plt.subplots(1, 2, figsize=(10, 4.2), gridspec_kw={"width_ratios": [1.4, 1]})
t, n = held["telltale"], held["naive"]
axes[0].bar(["Telltale", "Simple counter"], [t["falseN"], n["falseN"]], color=[AMBER, GREY], width=0.55)
for i, v in enumerate([t["falseN"], n["falseN"]]):
    axes[0].text(i, v + 45, f"{v:,}", ha="center", fontweight="bold")
axes[0].set_title("False alarms, held out (102 vehicle lines)", loc="left")
axes[0].set_ylim(0, n["falseN"] * 1.18)
axes[0].spines[["top", "right"]].set_visible(False)
prec = [t["precision"] * 100, n["precision"] * 100]
axes[1].bar(["Telltale", "Simple counter"], prec, color=[AMBER, GREY], width=0.55)
for i, v in enumerate(prec):
    axes[1].text(i, v + 0.7, f"{v:.0f}%", ha="center", fontweight="bold")
axes[1].set_title("Precision of judged alarms", loc="left")
axes[1].set_ylim(0, max(prec) * 1.25)
axes[1].yaxis.set_major_formatter(FuncFormatter(lambda v, _: f"{v:.0f}%"))
axes[1].spines[["top", "right"]].set_visible(False)
fig.tight_layout()
fig.savefig("docs/reports/benchmark-false-alarms.png", dpi=200)
plt.close(fig)

# 2. Longest held-out head starts
examples = site["examples"]
labels = [f"{e['line'].split('|')[2]} {e['line'].split('|')[0].title()} {e['line'].split('|')[1].title()}" for e in examples]
fig, ax = plt.subplots(figsize=(10, 4.4))
ax.barh(labels[::-1], [e["leadDays"] for e in examples][::-1], color=AMBER, height=0.55)
for i, e in enumerate(examples[::-1]):
    ax.text(e["leadDays"] + 18, i, f"{e['leadDays']} days before recall {e['recall']['campaign'][:6]}", va="center")
ax.set_xlim(0, 1250)
ax.set_xlabel("Days between Telltale lighting and the recall")
ax.set_title("Held-out signals with the longest head start", loc="left")
ax.spines[["top", "right"]].set_visible(False)
fig.tight_layout()
fig.savefig("docs/reports/benchmark-head-starts.png", dpi=200)
plt.close(fig)

# 3. Sonata engine reports by month, cumulative, with lit and recall markers
monthly = site["lines"]["HYUNDAI_SONATA_2013"]["monthly"]
months = [m[0] for m in monthly if "2014-01" <= m[0] <= "2017-12"]
engine = [m[2] for m in monthly if "2014-01" <= m[0] <= "2017-12"]
cum, run = [], 0
for v in engine:
    run += v
    cum.append(run)
fig, ax = plt.subplots(figsize=(10, 4.2))
ax.plot(months, cum, color=FG, linewidth=2)
ax.fill_between(months, cum, color=AMBER, alpha=0.18)
for date, label in [("2016-03", "Telltale lights\n31 Mar 2016, 9 reports"), ("2017-03", "Recall 17V226\n31 Mar 2017")]:
    i = months.index(date)
    ax.axvline(i, color=AMBER, linestyle="--", linewidth=1.2)
    ax.annotate(label, (i, cum[i]), textcoords="offset points", xytext=(-8, 18), color=AMBER, fontsize=10)
ax.set_xticks(range(0, len(months), 6))
ax.set_xticklabels([months[i] for i in range(0, len(months), 6)], rotation=0)
ax.set_ylabel("Cumulative engine failure reports")
ax.set_title("2013 Hyundai Sonata: engine reports filed with NHTSA, month by month", loc="left")
ax.spines[["top", "right"]].set_visible(False)
fig.tight_layout()
fig.savefig("docs/reports/sonata-timeline.png", dpi=200)
plt.close(fig)
print("wrote 3 charts")
