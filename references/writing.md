# Writing the script

The reel teaches one idea to someone who has never seen it. The viewer is a smart beginner: a college student or junior developer who knows what an app, a server and a database are, and nothing more. If the narration would only make sense to someone who already knows the topic, it has failed, however correct it is.

This guide is modelled on the creator whose reels this style comes from. Their reels hook with stakes, build up from what the viewer already knows, name things only after showing them, carry one concrete scenario from start to finish, and end with where the idea is used.

## The format: Hinglish interview reels (default)

This is the format the channel uses now. Plain English explainers got 34 and 68 views; the first Hinglish interview-hook reel got 1,329 on the same account. Follow every rule in this section. The teaching rules further down still apply to the middle of the reel; the English length and hook sections apply only when the person asks for an English reel.

### Language and voice

- **Hinglish**, spoken the way a senior friend talks: Hindi sentence structure, English tech words ("database ek row pe ek time pe ek hi update hone deta hai").
- **The person makes the audio in ElevenLabs** (they used the voice "Anant - Natural & Clear Educator"). You write the transcript; they paste it, generate, and hand you the MP3. Do not generate the voice yourself unless they ask.
- **The transcript for ElevenLabs** is in Devanagari for Hindi words and Latin script for English words, with emotion tags in square brackets before the phrase they colour: `[excited]`, `[serious]`, `[sarcastic]`, `[mischievously]`, `[curious]`, `[dramatic]`, `[calm]`, `[confident]`, `[whispers]`, `[normal]`, `[laughs]`, `[sighs]`, `[short pause]`, `[long pause]`. Save it as `transcript-elevenlabs.txt` in the video's channel folder and paste it in chat in a code block.
- **Pace**: keep it fast and energetic. The person rejected a calmer, fully reworded version ("previous was better"). When they dislike one line, change only that line and resend the whole transcript.
- **Speed** is not set in ElevenLabs (its slider tops out at 1.2 and barely changes the voice). `tools/audio.py prep` trims pauses and speeds the file to 1.2x afterwards.
- **The script.json narration** is the same words in Roman Hinglish (`"Ruko ruko, helicopter ginne mein fail ho aur Meta ka 50 LPA interview yahi poochta hai"`), one written word per spoken word, so captions are readable and the build can match them to the audio.

### Length

- About 190 words of transcript. After `prep` at 1.2x that is 60 to 75 s of voice; with a 4 s clip lead-in the reel lands at 65 to 80 s.
- If the audio comes out longer than 80 s, cut whole sentences from the MP3 (`tools/audio.py lines`, then `cut`): first a line that repeats the hook, then a definition the example already showed, then side points (payment edge cases, a recap of the scenario). Never speed past 1.3x.
- **The picture changes every 3 to 6 seconds.** Plan 13 to 16 scenes, one or two sentences each. The build warns about any scene over 7 s. Retention was the second problem after the hook; still pictures lose viewers. Inside a stage run the picture changes without a cut, so a scene boundary there is cheap: split long stage scenes freely.

### The first line has everything

The opening line carries the whole pitch in about 5 seconds: **a roast of the viewer, a real number, the interview question and the concept's name.** Examples that the person approved:

- "Ruko ruko.. Helicopter ginne mein fail ho, aur Meta ka 50 LPA interview yahi poochta hai: 10 lakh likes ek second mein, ginoge kaise?"
- "Limo drift dekhne mein maza aa raha hai? Raat 2 baje yahi bakwaas reels dekh rahe ho, aur tumhara batchmate 35 LPA le gaya. Kyunki use pata tha interviewer ka ye sawaal: do servers ki ghadi 1 second alag ho, kaun pehle aaya? Jawab hai clock drift."
- "Swiggy mein 43 lakh wali SDE-2 job ka interview tha. 90 minute ka round, aur interviewer poore round mein bas ek sawaal pe atka raha."

Rules:

1. **Career stakes, not news.** Name a company, a role and a package in LPA, or a batchmate who got the offer. The person rejected hooks built on YouTube or Cloudflare outages: the stakes must be the viewer's job.
2. **Roast the viewer**, personally: wasting time on bakwaas reels at 2 AM, failing to count helicopters, a resume that says "scalable systems". Follow the jab with the real question in the same breath, so the anger turns into curiosity. Pure insults get "Not interested" taps.
3. **Say it as sentences.** "Swiggy. SDE-2. 43 lakh ka package." sounded cringe; "Swiggy mein 43 lakh wali SDE-2 job ka interview tha" worked.
4. **The question is concrete**, with a number: "10 lakh likes ek second mein", "500 log ek hi second mein Buy dabate hain", "do servers ki ghadi 1 second alag ho".
5. **Then the template line** from the reference reels when it fits: "Faltu reels chhodo, 1 minute yahan dekh lo."
6. **With a borrowed clip**, the line refers to the clip ("Helicopter ginne mein fail ho", "Limo drift dekhne mein maza aa raha hai?") so the cut feels like a reveal, not a switch. See `hook-stealing.md`.

Show the person 3 to 5 hooks and stop until they pick one (SKILL.md, phase 1). Write nothing else before that.

### The beats after the hook

Each beat is one or two sentences and one scene:

1. **The naive answer, mocked**: "Simple hai na? Database mein ek row, likes = likes + 1. Bas. Offer letter print karwa lo." (`[sarcastic]`)
2. **Why it breaks, with numbers**: "Database ek row pe ek time pe ek hi update hone deta hai... 10 lakh log, ek row."
3. **The turn**: "To interviewer ka answer kya hai?"
4. **The fix, shown then named**: "Counter ko tod do... Isko bolte hain sharded counter."
5. **The interviewer's next attack**: "Ab interviewer ka agla vaar: ..." and the better fix.
6. **Where the viewer has seen it**: "Isliye viral reel pe likes ka number uchhalta hai."
7. **The next question for the comments**: "Agla sawaal aapke liye: ... Comment mein batao. Aur aise interview sawaalon ke liye follow kar lo."

Lines that recur on purpose across the series, so regular viewers feel the thread: "Database ek row pe ek time pe ek hi update hone deta hai", "jo wahan pehle pahuncha, wahi jeeta", "Ab interviewer ka agla vaar", "Agla sawaal aapke liye". A new reel can answer the previous reel's comment question.

### Facts

Package figures and "this company asks this" claims come from self-reported posts (LeetCode Discuss, levels.fyi). Phrase them as an interview story, check them with web search before the person records, and tell the person which claims you could not verify. Never invent a statistic like "90% log yahin reject hote hain"; it is the first thing commenters attack. Technical claims (row locks, NTP accuracy, Spanner's commit wait) must be textbook-correct.

## Length (English reels)

- 11 to 14 scenes. The validator allows 5 to 16.
- 250 to 320 words of narration, which is 85 to 110 seconds at about 3 words per second (measured on rendered reels; the engine trims pauses). Teaching properly takes this long. Don't cut an explanation to save ten seconds; cut a scene that repeats another.
- 14 to 32 words per scene, so the picture changes every 5 to 11 seconds. Do the sum before writing: 320 words over 13 scenes is about 24 words a scene, so plan short scenes from the start rather than cutting a 400-word draft. The validator warns above 36 words and rejects above 50: split long scenes into two pictures.
- The hook is short: under 22 words, so the second scene starts within about 7 seconds.

## Teaching rules

1. **Concept before name.** Show or describe the thing first, then give its name: "The service that sends the message is called the producer." Never open with the label ("Kafka is a distributed log") and hope the viewer catches up.
2. **Every buzzword gets plain words the first time it is said.** Anything a beginner might not know (API, client, partition, offset, token, replica, 429, latency) is explained in the same sentence or the one before, in words a beginner already has: "An API is the door your app knocks on to ask a server for data." After that, use the same word every time; don't switch to a synonym. The definition sentence is where jargon most often slips back in ("Kafka is a distributed log", "Kubernetes is an orchestrator"). If the definition needs a word like that, explain it in the same breath, or say it plainly: "a shared notebook where services write down what happened, in order".
3. **One new term per scene, at most six per reel.** The topic's own name doesn't count, so `define` can name the tool and its core term together ("Docker" and "container"). When the cap is reached, say the idea in plain words instead of adding a term ("shares the server's operating system" rather than "kernel"). If the idea needs more, the reel is too broad. Leave out terms the core idea doesn't need, even if they are famous.
4. **Build the prerequisites first.** Before the main idea, spend a scene on the building block a beginner is missing: "Before pooling, what's a connection? Your server and your database are two machines..."
5. **Carry one concrete scenario through the whole reel.** Pick a real-feeling situation with names and numbers: a Diwali sale on a shopping site, a user called Priya changing her email, ten thousand people booking the same concert ticket. Introduce it near the start, break it to show the problem, and come back to it at the end to show the idea fixing it.
6. **Show the failure before the fix, with numbers.** What actually goes wrong without the idea: "the database refuses with 'too many clients'", "for five minutes, everyone sees the old price".
7. **Naive fix, its cost, better fix.** When the topic has one, walk through the obvious answer and why it falls short before the real one. This is the part interviewers listen for.
8. **One everyday analogy, mapped precisely.** "A connection pool is like a bike rental stand: ten bikes, you take one, ride, return it. If all ten are out, you wait." Then return to the real thing. Analogies from daily life work best (a bouncer at a club, a railway ticket counter, a library card). Draw it, don't only write it: give it its own `analogy` scene (each everyday thing drawn next to the tech thing it stands for, joined by arrows), or at least give `define` an `analogy` sticky with an `analogyIcon`.
9. **Say why, not only what.** Each step of the mechanism comes with its reason: "Each partition is copied to another server, so if one machine dies, nothing is lost."
10. **Name a common wrong answer or the interviewer's follow-up.** "Most people say 'pick two of three'. That's not quite it." or "The next question: why not a pool of a thousand?" Answer it.
11. **Real products, real facts.** Name where this happens: GitHub's API allows 5,000 requests an hour, Instagram favours showing a reel over showing the latest one, banks favour a correct balance over staying up. Check every number and claim with web search when it's available. If you can't verify a detail, say it more generally rather than invent one.
12. **Invite the viewer to try it** when they can: "Open your browser's network tab and you'll see the 429."

Before building, read the narration from top to bottom as the beginner would. Underline every word they might not know. Each one must be explained at or before its first use, and each must be in the script's `terms` list (the validator checks the list against the narration).

## Pacing

Slow reels come from still boards and repeated points, not from a slow voice. The engine already trims pauses and keeps cuts tight, so the script decides the pace:

- Something on the board changes every 2 to 3 seconds. Give each element a cue, spread across the narration.
- Use the animated types (`bucket`, `traffic`, `meter`) wherever something moves, fills up or grows: requests, messages, tokens, packets, jobs, connections, load. Most reels need two or three of them.
- Every scene moves the story forward. If two scenes make the same point, keep the one with the better picture.

## Draw things, not words

A beginner remembers the picture, not the sentence. A board of boxes with words in them looks like slides, and slides feel like reading. Every scene draws at least one recognisable thing from the icon set (`references/scenes.md`, Icons): a server, a phone, a shipping container, a lock, a queue of people.

- **Give every thing an icon.** Each node in a `flow`, `cycle` or `traffic`, each group in a `cluster`, each side of a `compare`, each row of a `list`, each product in `uses`, the `hook` and the `define` term. The validator warns about every scene that has no picture.
- **Draw the analogy.** Use the `analogy` scene to show the everyday thing beside the tech thing, pair by pair: a shipping container next to a Docker container, a recipe next to an image, a kitchen next to a server. This is often the scene viewers remember best.
- **Pick the icon for the job the thing does, not its name.** A Docker image is a `file` (a recipe) or `layers`, a container is `container` or `box`, a registry is a `warehouse`, a log like Kafka is a `book` (a job queue is `queue`), a load balancer is `balance`, an API is `door` or `plug`. Never draw a logo; use the closest generic object.
- **Show failure with the x.** A crashed server, a lost message or a blocked user dims to grey and gets a white x badge (`"state": "down"` on a stage node, `tone: "bad"` on a node, `iconTone: "bad"` on the hook, `style: "cross"` on a list, `cues.down` on a traffic target). Keep it for problems: a screen note that is good news gets `noteTone: "good"`.
- **Animate the claim.** In a stage run: "it crashes" is `state: "down"` on the word, "it hands them out in turns" is a `flow` to a list of servers, "it pings every server" is a `ping` flow, "one server becomes three" is three new servers with `from`. With the other types: if the narration says "every consumer gets every message", use `traffic` in `fanout` mode; if it says "the other servers take over", use `balance` with `cues.down`; if it says "it catches up", use `queue` with `down` and `up`. A picture that contradicts the voice is worse than none.
- **At most one `code` scene.** Code is text. If the idea is "a Dockerfile lists the steps", a `flow` of icons (file, gear, box) teaches the same thing and stays visual. Keep `code` for a reel about a command or a config format, and keep it short.
- **The takeaway recaps in pictures.** Its `recap` row draws the story in two to four icons ("bot floods", "token bucket", "site stays up") above the one or two checks.

## Hooks (English reels)

The first sentence has to make the viewer need the answer. Open on stakes, never on a definition or "Today we'll learn". Patterns that work, with examples:

- **The interview trap:** "If an interviewer asks how you'd stop one user flooding your API, and you say 'just block them', you've already lost."
- **The everyday mystery:** "Your laptop says 'No internet' while YouTube is playing. Here's what it's actually checking."
- **The bug story:** "A user changed her email twice in two seconds. The database kept the first one. Here's why."
- **The scale question:** "Ten crore users, and every signup checks if the username is taken. How do you answer in under a millisecond?"
- **The surprising number:** "One click on 'Buy now' can fire forty requests. Here's what stops your server from drowning."
- **Everyone knows, then a twist:** "Everyone knows the rule: update the database, then delete the cache. Here's the case where that breaks."

The hook's picture (`hook`'s big word, a `meter`, a `screen` showing the error) must land in the first half second.

## The arc

1. **Hook** (`hook`, `meter`, `stat` or `screen`). Stakes in one or two sentences.
2. **The scenario** (often `screen`). The concrete situation the reel will follow, with names and numbers.
3. **Prerequisites** (0 to 2 scenes). The building block a beginner is missing, concept before name.
4. **The problem, failing** (1 or 2 scenes, often `meter` or `traffic`). What breaks without the idea, shown with numbers.
5. **The idea, named** (`define` with an icon, then an `analogy` scene). One plain sentence after the viewer has seen why it's needed, then the everyday comparison drawn pair by pair.
6. **How it works** (2 to 4 scenes). One step per scene, each with its reason, each new term explained. Animate it: `traffic`, `bucket`, `flow`, `cycle`.
7. **The catch** (1 scene, `compare`, `list` or `code`). The naive fix that falls short, the common wrong answer, or the interviewer's follow-up, answered.
8. **Back to the scenario** (often `screen`). The same situation, now working because of the idea.
9. **Where it's used** (`uses`). Two to four real products and what each uses the idea for, with a specific fact where you have one.
10. **Takeaway** (last scene, always `takeaway`, with a `recap` row of icons). The one-line answer the viewer could say in an interview, the trade-off or when not to use it, then a call to action or a question for the comments. Don't skip the trade-off: without it the ending sounds like an ad, and interviewers always ask "when wouldn't you use it?" ("How does your college Wi-Fi login look? Tell me below").

**For an algorithm or data structure** (binary search, hashing, a sorting method, a tree), the same arc with three changes: the scenario is a concrete input with real values ("find 23 in this list of 10 numbers"), "how it works" walks that input step by step in an `array` scene (one step per sentence), and the catch is its cost or precondition (it needs sorted data, the worst case is slow). Say the cost in plain counts before the notation: "a million items, twenty checks" first, then "that's log n".

Each scene answers the question the previous one raised. Read the narration on its own: it should work as a 90-second podcast clip that a beginner could follow without the pictures.

## Writing for the ear

The narration is read by a text-to-speech voice and shown as captions, so:

- Short sentences, 6 to 14 words. One idea each.
- Talk like a senior friend explaining at a whiteboard: "Say you run a shopping site.", "Here's the catch.", "Now look what happens." Rhetorical questions are good ("So what does the server do?"), as long as the next sentence answers them.
- Contractions are fine and sound natural ("it's", "you'd").
- Speak to the viewer: "you", "your app".
- No brackets, markdown, slashes or emoji. No em or en dashes: the validator rejects them because the voice pauses oddly; use a comma or a full stop.
- Write numbers the way they should be read when it matters: "one hundred" and "100" both work, "10x" is read as "10 x", so write "ten times".
- IP addresses, versions and other dotted numbers: the voice reads "93.184.216.34" as a decimal number. In the narration write it as it is said, "ninety three dot one eight four dot two one six dot thirty four", or better, don't read it out at all ("an address like ninety three dot something") and show the digits on the board, in a `screen` row or a `stat` value. The same goes for "v2.1" (write "version two point one").
- Acronyms the voice should spell out work as capitals (API, CPU, DNS). Words it gets wrong go in `pronounce` (see SKILL.md), for example `"kubectl": "cube control"`, `"k8s": "kubernetes"`, `"etcd": "et-see-dee"`, `"nginx": "engine x"`, `"PostgreSQL": "postgres"`, `"OAuth": "oh auth"`, `"YAML": "yammel"`. A `pronounce` key matches a whole word, ignoring case, surrounding punctuation and a possessive 's, so `"kubectl"` also covers "Kubectl," and "kubectl's". It never matches inside a longer word. To fix part of a domain like ".com", write the narration the way it should sound ("dot com") instead.
- End the last scene with a call to action in the narration too, so the voice and the sticky note agree.

## Titles

- Every scene has a title, under about 26 characters so it stays on two lines (hard limit 34).
- Sentence case. A short claim or question: "Where it sits", "Pods die. That's fine", "Why not just use VMs?".
- The title is the headline of the scene, not a label of its type. "How it works" is weak; "The scheduler picks a node" is strong.
- The video's top-level `title` (cover and post) follows the same rules. Don't promise a length ("in 60 seconds") unless the rendered video really is that long.
- A number and its short unit stay together on one line automatically ("3 AM", "10 ms").

## Labels on the board

The board shows the picture, not the sentence. Labels are 1 to 4 words ("Rate limiter", "+10 / sec", "spends 1"). If a label repeats half the narration, cut it down. Sticky notes and `note` fields are the exception: they hold one memorable fact in a short sentence.

## Cue words: cutting to the voice

Every element can have a `cue`, a word (or two-word phrase) from the same scene's narration. The element is drawn when the voice says it. Rules that make cues land well:

- Pick the word that names the element: the node "Scheduler" cues on "scheduler".
- Cues are matched in order, each search starting after the previous match, so list elements in the order the narration mentions them. A repeated word ("pod", "pod", "pod") lines up one by one.
- A cue only needs the start of a word: "refill" matches "refills".
- Every cue must actually be in that scene's narration. The validator checks this.
- The first element should appear in the first sentence. Until its cue word, the board is empty, and the storyboard cannot show that because it grabs each scene's last frame. The validator warns when the first cue comes after 30% of the narration.
- Elements without a cue are spread evenly over the first three quarters of the scene, which is fine for minor items.

## Choosing scene types

Match the shape of the idea, and avoid the same type twice in a row, except for `stage` runs (that is the point of them) and `array` scenes that continue the walk. Whatever the type, give its things icons (see "Draw things, not words" above):

| The idea is... | Use |
|---|---|
| The mechanism: parts of a system and what happens between them over several steps (a crash, a fix, traffic, failover, replication, caching) | a run of 3 to 6 `stage` scenes. This is the default for the middle of the reel |
| A surprising number or word to open on | `hook` (or `stat`, or `meter` when the number climbs past a limit, or a `stage` scene with a `stat`) |
| Things moving through a system, as a single picture outside a stage run | `traffic` (`balance` spreads them, `filter` drops some in red, `queue` lines them up) |
| A limited supply that gets used up: tokens, connections, threads, quota | `bucket` (`spend` refills from a tap, `borrow` returns after use) |
| A number climbing toward or past a limit: load, memory, latency, cost | `meter` |
| An algorithm narrowing down cells: binary search, two pointers, sliding window, hash buckets | `array` |
| Things placed on a circle: a hash ring, servers taking turns | `ring` |
| Comparing a few amounts: probabilities, shares, sizes | `bars` |
| "X is ..." | `define` (with `icon`) |
| "It's like ...": the everyday comparison, two or three pairs | `analogy` (right after `define`) |
| A sequence: request path, pipeline, steps that hand off | `flow` |
| Containment: X holds Ys which hold Zs | `cluster` |
| A loop that repeats: control loop, retry, lifecycle | `cycle` |
| Two options, before vs after, good vs bad | `compare` |
| Several parallel points: tips, problems, features | `list` |
| One number that matters | `stat` |
| Config, a command or a few lines of code | `code` (at most once per reel) |
| The real-world moment: an error page, an app screen, a notification, a dashboard | `screen` |
| Where the idea is used: real products and what they use it for | `uses` (second to last) |
| The closing summary | `takeaway` |

## The post

`post.caption`: 2 to 4 sentences. Restate the hook, say what they will learn (including the real-world example), end with "Save this for later" or a question to drive comments. `post.hashtags`: 5 to 10, mixing broad (#softwareengineering, #coding) and specific (#kubernetes, #devops). `coverNote`: up to 40 characters for the sticky note on the cover, such as "Asked in every backend interview" or "Save this for your interview". The cover also draws the hook's icon (or the first icon in the reel), so pick a hook icon that reads on its own at thumbnail size.
