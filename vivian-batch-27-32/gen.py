#!/usr/bin/env python3
"""Vivian batch 27-32: scripts + Aria VO recording + manifest.
Usage: python3 gen.py write-scripts | record | manifest
Adapted from batch 21-26 gen.py (same structure, SPEEDS mechanism,
record/manifest/split_phrases logic).
"""
import json, os, re, subprocess, sys
from concurrent.futures import ThreadPoolExecutor, as_completed

BASE = os.path.expanduser("~/workspace/vivian-reels/batch-27-32")
TTS = "/opt/hatch/bin/tts"

# (segment_key, section_label, text)
EPISODES = {
 27: ("in-laws / mother-in-law", [
  ("hook", "HOOK",
   'My mother-in-law is coming to visit. So I made a list of how to survive the week.'),
  ("j1", "JOKE 1 - SUITCASES",
   'She arrived with four suitcases for a two day visit. I said, "Mom, we have a washing machine." She said, "I know. I brought my own soap." I said, "Why?" She said, "Yours smells wrong."'),
  ("j2", "JOKE 2 - SOUP",
   'Then she walked into my kitchen and said, "Let me show you how to make soup." I said, "I know how to make soup." She said, "Your soup has no soul." I said, "My soup has salt. That is quite enough soul."'),
  ("j3", "JOKE 3 - KIDS",
   'Then she looked at the kids and said, "They are too thin." I said, "They ate an hour ago." She said, "They need more food. When I raised my son, he ate everything." I said, "That explains a lot."'),
  ("j4", "JOKE 4 - MY SON",
   'Then she said, "My son works too hard. You should let him rest." I said, "He rests every day. On the couch." She said, "He is tired." I said, "He is tired because he played games all night." She said, "My son is a good boy."'),
  ("j5", "JOKE 5 - STAYING LONGER",
   'Then on the last day she said, "I am staying one more week." I said, "One more week?" She said, "I will teach you my soup." I said, "My soup has a soul now."'),
  ("cta", "CTA",
   'Which one is your mother-in-law? Be honest. Drop a laughing face if it is yours.'),
 ]),
 28: ("cooking / kitchen disasters", [
  ("hook", "HOOK",
   'My husband decided to cook dinner. So I made a list of the disasters.'),
  ("j1", "JOKE 1 - RECIPE",
   'He found a recipe online. It said, "Easy dinner in twenty minutes." I said, "That sounds nice." He said, "It has forty steps." I said, "Forty steps is not easy. That is a marathon with onions."'),
  ("j2", "JOKE 2 - SMOKE ALARM",
   'Then the smoke alarm went off. I said, "What is burning?" He said, "Nothing. That is the dinner bell." I said, "The dinner bell is a fire alarm?" He said, "It means the food is ready. Or the kitchen is ready to leave."'),
  ("j3", "JOKE 3 - SALT",
   'Then he said, "How much salt do I add?" I said, "A little." He said, "How little?" I said, "A pinch." He poured in the whole bag. I said, "That is not a pinch. That is the whole ocean."'),
  ("j4", "JOKE 4 - TASTE TEST",
   'Then I tasted it and said, "It needs something." He said, "What?" I said, "A miracle." He said, "Try again. It is not that bad." I said, "The dog smelled it and walked away. The dog eats socks."'),
  ("j5", "JOKE 5 - CLEANUP",
   'Then I looked at the kitchen and said, "What happened here?" He said, "I cooked." I said, "Every pot is dirty. The floor is sticky." He said, "Cooking is messy." I said, "You made one dinner and destroyed the whole kitchen. The kitchen needs a vacation."'),
  ("cta", "CTA",
   'Which one is your husband? Be honest. Drop a laughing face if it is yours.'),
 ]),
 29: ("neighbors", [
  ("hook", "HOOK",
   'Our neighbor is a little too friendly. So I made a list.'),
  ("j1", "JOKE 1 - LADDER",
   'He knocked on our door and said, "Can I borrow your ladder?" My husband said, "Sure." He returned it a week later. Broken. I said, "The ladder is broken." He said, "It was like that." I said, "It was a ladder."'),
  ("j2", "JOKE 2 - LAWN",
   'Then on Sunday at six in the morning, his lawn mower started. I said, "Who mows the lawn at six?" My husband said, "Our neighbor. He loves his grass." I said, "He loves his grass more than my sleep."'),
  ("j3", "JOKE 3 - FENCE",
   'Then he said, "Your tree is on my side of the fence." I said, "It is a tree. It grows." He said, "It drops leaves in my yard." I said, "Leaves fall down. That is what leaves do. They are not trespassing."'),
  ("j4", "JOKE 4 - MUSIC",
   'Then at midnight his music started. Loud music. I said, "Is he having a party?" My husband said, "Every night is a party." I said, "Should we call someone?" He said, "No. He will invite us. And we will have to go."'),
  ("j5", "JOKE 5 - WAVING",
   'Then every morning he waves at us. Big wave. Big smile. I said, "Why does he wave so much?" My husband said, "He is friendly." I said, "He waved at me six times today. I only left the house once."'),
  ("cta", "CTA",
   'Which one is your neighbor? Be honest. Drop a laughing face if it is yours.'),
 ]),
 30: ("pets / dog", [
  ("hook", "HOOK",
   'We got a dog. My husband said he would train it. So I made a list.'),
  ("j1", "JOKE 1 - SHOE",
   "On day one the dog ate my husband's shoe. He said, \"Good dog. It was an old shoe.\" I said, \"It was your new shoe.\" He said, \"Now it is a chewed shoe.\" I said, \"The dog is not trained. The dog is a shoe thief.\""),
  ("j2", "JOKE 2 - WALK",
   'Then my husband took the dog for a walk. The dog walked him. He ran past our house twice. I said, "Who is walking who?" He said, "The dog knows the way. I am just the leash holder."'),
  ("j3", "JOKE 3 - VET",
   'Then we went to the vet. The doctor said, "Your dog is healthy." My husband said, "Great." Then he saw the bill. He said, "The dog is healthy, but I am not. My wallet is sick."'),
  ("j4", "JOKE 4 - COUCH",
   'Then the dog took the couch. My husband sat on the floor. I said, "Why are you on the floor?" He said, "The dog was here first." I said, "It is our couch." He said, "Not anymore. The dog pays rent in cuddles."'),
  ("j5", "JOKE 5 - BATH",
   'Then it was bath time. The dog hid under the bed. My husband said, "Come out, buddy." The dog did not move. I said, "Pick him up." He picked him up and got soaked. He said, "The dog always wins."'),
  ("cta", "CTA",
   'Which one is your dog? Be honest. Drop a laughing face if it is yours.'),
 ]),
 31: ("doctor / checkup", [
  ("hook", "HOOK",
   'My husband went to the doctor. So I made a list of the checkup.'),
  ("j1", "JOKE 1 - BLOOD PRESSURE",
   'The doctor said, "Your blood pressure is high." My husband said, "The machine is broken." The doctor said, "It is not broken." My husband said, "I am nervous. White coats make me nervous." I said, "The coat is not the problem."'),
  ("j2", "JOKE 2 - WALK",
   'Then the doctor said, "Walk thirty minutes every day." My husband said, "I will." The next day he walked to the fridge. And back. I said, "That is not thirty minutes." He said, "It is thirty seconds. Close enough."'),
  ("j3", "JOKE 3 - SUGAR",
   'Then the doctor said, "Less sugar." My husband said, "No problem." That night I found candy under his pillow. I said, "What is this?" He said, "Medicine." I said, "Candy is not medicine." He said, "It makes me happy. Happy is healthy."'),
  ("j4", "JOKE 4 - PHARMACY",
   'Then we went to the pharmacy. The pills cost forty dollars. My husband said, "Forty dollars for pills?" I said, "Take them every day." He said, "I will take them when I remember." I said, "You never remember. That is why you need the pills."'),
  ("j5", "JOKE 5 - FOLLOW-UP",
   'Then a month later the doctor said, "How do you feel?" My husband said, "Great." The doctor said, "You gained five pounds." My husband said, "That is muscle." I said, "That is candy under your pillow. The doctor knows everything."'),
  ("cta", "CTA",
   'Which one is your husband? Be honest. Drop a laughing face if it is yours.'),
 ]),
 32: ("money / budget", [
  ("hook", "HOOK",
   'My husband made a budget. So I made a list of how it went.'),
  ("j1", "JOKE 1 - ONE THING",
   'He came home with a big box and said, "I only bought one thing." I said, "What is in the box?" He said, "A television." I said, "One thing? That is the biggest thing." He said, "But it was only one."'),
  ("j2", "JOKE 2 - SALE",
   'Then he said, "It was on sale. I saved money." I said, "How much did you spend?" He said, "Five hundred dollars." I said, "You spent five hundred to save one hundred. That is not saving. That is shopping with math."'),
  ("j3", "JOKE 3 - BUDGET APP",
   'Then he downloaded a budget app. It told him, "You spent too much." He deleted the app. I said, "Why did you delete it?" He said, "It was judging me. An app should not judge me."'),
  ("j4", "JOKE 4 - COFFEE",
   'Then he said, "Coffee is only five dollars a day." I said, "Five dollars every day is a lot." He said, "It is just coffee." I said, "That is one hundred fifty dollars a month. For coffee. Your coffee costs more than our lights."'),
  ("j5", "JOKE 5 - SECRET DRAWER",
   'Then I opened his drawer and said, "What are all these gadgets?" He said, "They were on sale." I said, "You have five watches." He said, "Each one tells the time." I said, "You have two wrists. That is three watches too many."'),
  ("cta", "CTA",
   'Which one is your husband? Be honest. Drop a laughing face if it is yours.'),
 ]),
}

def word_count(ep):
    return sum(len(t.split()) for _, _, t in EPISODES[ep][1])

def write_scripts():
    os.makedirs(f"{BASE}/scripts", exist_ok=True)
    for ep in sorted(EPISODES):
        theme, segs = EPISODES[ep]
        parts = []
        for key, label, text in segs:
            parts.append(f"{label}\n{text}\n")
        path = f"{BASE}/scripts/ep{ep}.txt"
        with open(path, "w") as f:
            f.write("\n".join(parts))
        print(f"ep{ep} ({theme}): {word_count(ep)} words -> {path}")

# TTS speed per episode (100 = default). Same Aria rate as batch 21-26
# (~3.0-3.15 w/s at speed 100); speed scales duration linearly.
# Targets ~84s per episode.
SPEEDS = {27: 91, 28: 91, 29: 91, 30: 89, 31: 99, 32: 93}

def record_one(job):
    ep, key, text, out = job
    for attempt in (1, 2):
        r = subprocess.run(
            [TTS, "speak", "--voice", "avocado_v2:MAI_01", "--language", "en",
             "--speed", str(SPEEDS[ep]),
             "--output", out, "--text-stdin"],
            input=text.encode(), capture_output=True, timeout=180)
        if r.returncode == 0 and os.path.exists(out) and os.path.getsize(out) > 1000:
            return (ep, key, "ok", "")
        err = (r.stderr or b"").decode(errors="replace")[-300:]
    return (ep, key, "FAIL", err)

def record():
    jobs = []
    for ep in sorted(EPISODES):
        d = f"{BASE}/vo/ep{ep}"
        os.makedirs(d, exist_ok=True)
        for key, label, text in EPISODES[ep][1]:
            jobs.append((ep, key, text, f"{d}/vo-{key}.mp3"))
    print(f"{len(jobs)} jobs, 6 workers")
    fails = []
    with ThreadPoolExecutor(max_workers=6) as ex:
        futs = {ex.submit(record_one, j): j for j in jobs}
        for fut in as_completed(futs):
            ep, key, status, err = fut.result()
            print(f"ep{ep} vo-{key}: {status}" + (f" {err}" if err else ""), flush=True)
            if status != "ok":
                fails.append((ep, key, err))
    print("FAILURES:", fails if fails else "none")

def duration(path):
    r = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration",
                        "-of", "csv=p=0", path], capture_output=True, text=True)
    return round(float(r.stdout.strip()), 2)

def split_phrases(text):
    """Greedy lines of <=5 words, break early at sentence end when >=3 words."""
    words = text.split()
    lines, cur = [], []
    for w in words:
        cur.append(w)
        ends = w.rstrip('"').endswith((".", "?", "!"))
        if len(cur) >= 5 or (ends and len(cur) >= 3):
            lines.append(" ".join(cur)); cur = []
    if cur:
        lines.append(" ".join(cur))
    # merge a trailing 1-word line into the previous line
    if len(lines) > 1 and len(lines[-1].split()) == 1:
        lines[-2] = lines[-2] + " " + lines[-1]
        lines.pop()
    return lines

def manifest():
    out = []
    for ep in sorted(EPISODES):
        theme, segs = EPISODES[ep]
        total = 0.0
        seg_list = []
        for key, label, text in segs:
            f = f"vo/ep{ep}/vo-{key}.mp3"
            d = duration(os.path.join(BASE, f))
            total += d
            lines = split_phrases(text)
            if key == "hook":
                tag = "hook"
                phrases = [[ln, tag] for ln in lines]
            elif key == "cta":
                phrases = [[ln, "cta"] for ln in lines]
            else:
                phrases = []
                for i, ln in enumerate(lines):
                    t = "punch" if i >= len(lines) - 2 else "normal"
                    phrases.append([ln, t])
            # verify phrases join back to spoken text
            joined = " ".join(ln for ln, _ in phrases)
            assert joined == text, f"ep{ep} {key}: phrase join mismatch"
            seg_list.append({"name": key, "file": f, "duration": d, "phrases": phrases})
        out.append({"ep": ep, "theme": theme, "word_count": word_count(ep),
                    "vo_total": round(total, 2), "segments": seg_list})
        print(f"ep{ep}: {word_count(ep)} words, vo_total {total:.2f}s, "
              + ", ".join(f"{s['name']}={s['duration']}" for s in seg_list))
    with open(f"{BASE}/manifest.json", "w") as f:
        json.dump(out, f, indent=2)
    print("manifest written")

if __name__ == "__main__":
    cmd = sys.argv[1]
    {"write-scripts": write_scripts, "record": record, "manifest": manifest}[cmd]()
