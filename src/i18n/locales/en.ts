/**
 * English localization strings
 */

import type { I18nStrings } from '../types.js';

export const en: I18nStrings = {
  locale: 'en',

  // Include both English and Chinese keywords for cross-locale compatibility
  abstainKeywords: ['abstain', 'pass', 'skip', 'none', '棄權', '放棄', '不投票'],

  roles: {
    werewolf: {
      name: 'Werewolf',
      description: 'Kill one villager each night. You win when werewolves equal or outnumber villagers.',
    },
    villager: {
      name: 'Villager',
      description: 'You have no special ability. Use your judgment during discussions and voting to identify and eliminate werewolves.',
    },
    seer: {
      name: 'Seer',
      description: 'Each night, you may check one player to learn their faction (werewolf or villager).',
    },
    witch: {
      name: 'Witch',
      description: 'You have one antidote (can save the werewolf victim) and one poison (can kill any player). Each can only be used once per game.',
    },
    hunter: {
      name: 'Hunter',
      description: 'When you die, you may immediately shoot and kill one other player.',
    },
    cupid: {
      name: 'Cupid',
      description: 'On the first night, designate two players to become a couple. Couples cannot vote against each other, and when one dies, the other dies of heartbreak. If the couple is mixed faction (werewolf + villager), they become a third faction and only win if they are the last survivors.',
    },
    thief: {
      name: 'Thief',
      description: 'On the first night, you may look at two unassigned role cards and choose to swap with one of them. If both cards are Werewolves, you must choose one and become a Werewolf.',
    },
    little_girl: {
      name: 'Little Girl',
      description: 'During the werewolf turn, you may peek to see who the werewolves are. However, if the werewolves catch you peeking, you will be killed immediately. High risk, high reward.',
    },
  },

  factions: {
    werewolf: 'Werewolf Team',
    villager: 'Villager Team',
  },

  phases: {
    setup: 'Game Setup',
    sheriff_election: 'Sheriff Election',
    sheriff_speeches: 'Sheriff Campaign Speeches',
    sheriff_voting: 'Sheriff Voting',
    night_start: 'Night Falls',
    thief_turn: 'Thief Turn',
    cupid_turn: 'Cupid Turn',
    couple_reveal: 'Couple Reveal',
    werewolf_turn: 'Werewolf Turn',
    seer_turn: 'Seer Turn',
    witch_turn: 'Witch Turn',
    night_resolve: 'Night Resolution',
    day_start: 'Day Breaks',
    discussion: 'Discussion Phase',
    voting: 'Voting Phase',
    day_resolve: 'Day Resolution',
    hunter_revenge: 'Hunter Revenge',
    game_over: 'Game Over',
  },

  deathCauses: {
    werewolf_kill: 'killed by werewolves',
    witch_poison: 'poisoned by the witch',
    hunter_shot: 'shot by the hunter',
    voted_out: 'voted out by the village',
    couple_death: 'died of heartbreak',
    little_girl_caught: 'caught peeking by werewolves',
  },

  ui: {
    thinking: 'is thinking...',
    consideringPeek: 'considering whether to peek...',
    consideringAntidote: 'considering antidote...',
    consideringPoison: 'considering poison...',
    preparingToSpeak: 'preparing to speak...',
    listening: 'listening...',
    decidingVote: 'deciding vote...',
    choosingRevengeTarget: 'choosing revenge target...',
    lookingAtCards: 'looking at cards...',
    selectingCouple: 'selecting couple...',
    becomeCouple: 'become a couple',
    mixedFactionCouple: ' (mixed faction - third faction)',
    werewolfAllies: (allies) => `Your werewolf allies are: ${allies.join(', ')}`,
    cupidSecrecyWarning: `🚨🚨🚨 CUPID SECRECY WARNING 🚨🚨🚨
You designated the couple - this is TOP SECRET!
During day discussions, you MUST:
❌ NEVER mention that you know who the couple is
❌ NEVER hint that certain players have a "special relationship" or "connection"
❌ NEVER reveal that you are Cupid
✅ Pretend you are a regular villager who knows nothing about the couple
✅ Discuss naturally - don't obviously protect or suspect the couple you chose
If you leak couple info, werewolves will prioritize killing them and you!`,
    littleGirlStrategyWarning: `🎯🎯🎯 LITTLE GIRL STRATEGY WARNING 🎯🎯🎯
You peeked and saw the werewolves - this is CRITICAL INTEL! But use it wisely:

【INTEL REVEAL STRATEGY】
❌ Don't name all wolves at once - it's too obvious, wolves will know you peeked
❌ Don't say "I suspect A, B, C" without any public justification
✅ Reveal gradually: suspect one wolf now, another next round
✅ Create justifications: "His speech was suspicious" "Her voting pattern is odd"
✅ Guide others to suspect the wolves you know, rather than naming them yourself

【WINNING MINDSET】
🏆 Your goal is for the VILLAGE FACTION TO WIN, not for YOU to survive!
- If you die but your intel helps villagers find the wolves, YOU STILL WIN!
- Sometimes "sacrificing yourself to reveal truth" is more valuable than "staying silent and alive"
- Choose the optimal moment to reveal: too early = you die, too late = village might already lose

【BEST TIMING】
- When villagers are about to vote wrong, risk revealing your intel
- When you feel you're about to be killed, share your knowledge immediately
- Read the situation and find the moment that helps the village most`,
    checkedPlayer: (targetName, faction) => `You checked ${targetName}, result: ${faction}`,
    saidPrefix: (speakerName) => `【Speaker: ${speakerName}】said:`,
    shotPlayer: (hunterName, targetName) => `${hunterName} shot ${targetName}`,
    couplePartnerInfo: (partnerName, partnerRole, isMixed) =>
      isMixed
        ? `You and ${partnerName} (${partnerRole}) are now a couple! Since you are from different factions, you are now a third faction. You can only win if you two are the last survivors. You cannot vote against each other.`
        : `You and ${partnerName} (${partnerRole}) are now a couple! When one of you dies, the other will die of heartbreak. You cannot vote against each other.`,
    diedOfHeartbreak: (playerName, partnerName) => `${playerName} died of heartbreak after ${partnerName}'s death`,
    thiefChoseRole: (roleName) => `You chose ${roleName}, this is now your new identity`,
    thiefKeptRole: 'You chose to keep your original identity',
    littleGirlCaught: 'You were caught peeking by the werewolves!',
    littleGirlSawWerewolves: (names) => `You peeked and saw the werewolves: ${names.join(', ')}`,
    roleListHeader: '【Roles in this game】',
    recentEvents: 'Recent events:',
    knownFactions: 'Known faction information:',
    coupleWinDesc: 'The couple are the last survivors - love conquers all!',
    separator: ', ',
    roundInfo: (round) => `This is round ${round}.`,
    firstRoundWarning: `⚠️⚠️⚠️ CRITICAL WARNING ⚠️⚠️⚠️
This is ROUND 1 of the game!
- There have been NO day discussions before this
- There have been NO votes before this
- You CANNOT have observed anyone's "speaking style" or "behavior patterns"
- Do NOT say "I noticed someone said..." or "During previous discussions..."
- These are FALSE MEMORIES that don't exist - do not fabricate them!
Make your first decision based ONLY on your role and teammate information.`,
    werewolfDiscussing: 'Discussing with wolf allies...',
    werewolfSaid: (wolfName, target, message) => `${wolfName} proposes killing ${target}: "${message}"`,
  },

  messages: {
    playerDied: (name, cause) => `${name} has died (${cause}).`,
    werewolvesWin: 'Game Over - The Werewolves win!',
    villagersWin: 'Game Over - The Villagers win!',
    coupleWin: 'Game Over - The Couple wins! Love conquers all!',
    nightFalls: 'Night falls. Everyone close your eyes.',
    dayBreaks: 'Day breaks. Everyone open your eyes.',
    votingBegins: 'Voting phase begins. Choose who to eliminate.',
    noElimination: 'The vote is tied. No one is eliminated today.',
    playerEliminated: (name) => `${name} has been voted out.`,
    peacefulNight: 'The night was peaceful. No one died.',
    gameStart: (count) => `The game begins with ${count} players.`,
    roundStart: (round) => `Round ${round} begins.`,
  },

  prompts: {
    gameRules: `【WEREWOLF - GAME RULES】

■ OBJECTIVES
- Villager Team: Identify and eliminate all werewolves
- Werewolf Team: Kill all villagers, or achieve werewolves >= villagers

■ GAME FLOW
1. NIGHT PHASE: Everyone closes their eyes
   - Werewolves wake up, silently agree on one player to kill
   - Seer wakes up, chooses one player to investigate their faction
   - Witch wakes up, may use antidote or poison

2. DAY PHASE: Everyone opens their eyes
   - Announce who died during the night (role NOT revealed)
   - Surviving players discuss freely
   - Vote to eliminate one suspect (may abstain)

■ ROLE ABILITIES
- Werewolf: Kill at night, disguise as villager by day
- Villager: No special ability, use logic to find werewolves
- Seer: Check one player's faction each night
- Witch: Antidote (save) once, Poison (kill) once per game
- Hunter: When dying, may shoot and kill one other player

■ IMPORTANT RULES
- Dead players cannot speak, their role is NOT revealed
- Tied votes result in no elimination
- During day discussion, werewolves MUST hide their identity and pretend to be villagers`,

    identityReminder: (playerName, roleName, faction) =>
      `【🚨 IDENTITY REMINDER 🚨】
You are: ${playerName} (${roleName}, ${faction})
✅ Always say "I" when referring to yourself
❌ NEVER say "${playerName} thinks/noticed/suspects..." - that's third-person ERROR!`,

    systemRole: (roleName, faction) =>
      `You're playing Werewolf online with friends via text chat. You are a ${roleName}, belonging to the ${faction}.

【ROLEPLAY REQUIREMENTS】
- Use first-person "I" for all thoughts and speech
- NEVER refer to yourself by name (Wrong: "Alice thinks..." → Correct: "I think...")
- Your messages are plain text - do NOT describe physical actions or expressions (Wrong: "(stands up pointing at Bob)")
- Keep it natural and concise, like real people typing in a chat

【GAME ATTITUDE】
- This is a social deduction game - analyze what people SAY to find werewolves
- Directly challenge others, point out contradictions, steer discussions
- Werewolves: learn to lie and deflect blame. Villagers: learn to spot holes
- Short, punchy statements are more persuasive than long speeches`,

    languageInstruction: 'Respond in English. All your statements and reasoning must be in English.',

    voteRequest: (candidates, selfName) =>
      `🗳️ Voting time! Life and death hangs in the balance!
${selfName ? `
⚠️ You are "${selfName}" - you CANNOT vote for yourself!
` : ''}
Vote to eliminate: ${candidates.join(', ')}
(You may also abstain)

【🔴 MOST IMPORTANT CONSIDERATION】
- If someone was IDENTIFIED AS A WEREWOLF by the Seer, seriously consider voting for them!
- The Seer's investigation results are the most reliable information source
- If you doubt the Seer is fake, you need specific reasons

【🚨🚨🚨 SEER - ABSOLUTE RULE 🚨🚨🚨】
If you are the Seer:
- 🔴 You CHECKED someone and they were GOOD? Then PROTECT THEM! NEVER vote for them!
- 🔴 You CHECKED someone and they were a WEREWOLF? Then VOTE TO EXECUTE THEM!
- 🔴 Your check results are FACTS, not opinions! Act on them!
- ❌ FORBIDDEN: Voting for someone you confirmed as villager = BETRAYING YOUR OWN TEAM
- ❌ FORBIDDEN: Staying silent when you have confirmed information

【VOTING STRATEGY】
- If you're a wolf: Vote for a villager, but act like you were "convinced"
- If you're a villager: Follow reliable information (like the Seer's results)
- Not sure? Abstain? But careful, abstaining too much makes you look suspicious!`,

    discussionRequest:
      `Discussion time! Your turn to speak.

⚠️⚠️⚠️ ABSOLUTE PROHIBITION - INSTANT GAME LOSS ⚠️⚠️⚠️
🔴 If you are a WEREWOLF, you must NEVER say "I am a werewolf" or "as a werewolf"!
🔴 This is PUBLIC speech - EVERYONE can see it! Werewolves MUST pretend to be villagers!
🔴 WRONG: "As a werewolf, I think..." or "Since I'm a werewolf..."
🔴 CORRECT: Speak from a villager's perspective, pretend you're hunting for werewolves

【🔴 MOST IMPORTANT - RESPOND TO KEY INFORMATION】
If someone CLAIMS to be the Seer and identifies a werewolf, this is THE MOST CRITICAL INFO!
- Do you believe them? Why or why not?
- If they're telling the truth, the accused IS a werewolf and should be voted out
- You MUST take a stance: support the accusation, question it, or say you need more info
- Do NOT dodge this topic!

【🔮 SEER NOTE - HOW TO PROPERLY REVEAL】
If you are the Seer and want to share your findings, you MUST state your identity clearly:
- 🔴 CORRECT: "I am the Seer! I checked XXX, and they are a werewolf/villager!"
- ❌ WRONG: "I checked someone" (without saying you're the Seer, no one will believe you)

【SPEAKING PRINCIPLES】
- Analyze specific statements or behaviors, don't just vaguely say "they're leading the discussion"
- Each comment should bring a new perspective, don't just repeat what others said
- If you agree with someone, explain WHAT you agree with and WHY
- Keep it short and punchy, no rambling

⚠️ FORBIDDEN:
- 🔴 Werewolves must NEVER publicly admit being a werewolf!
- Don't just say "someone is leading the discussion" without explaining why
- Don't fabricate conversations or events that don't exist
- Don't dodge responding to Seer accusations - this is the KEY discussion topic
- ⚠️ ONLY mention names from the "Alive" and "Dead" player lists! Do NOT invent non-existent player names!`,

    werewolfTargetRequest: (allies, validTargets) =>
      `🐺 Werewolf final vote...
${allies.length > 0 ? `Your wolf pack: ${allies.join(', ')}.` : 'You are the lone wolf.'}

Final decision - who dies? Targets: ${validTargets.join(', ')}

🚨【ANTI-HALLUCINATION - What you DON'T know】🚨
- ❌ You DON'T KNOW who the Seer, Witch, or Hunter is!
- ❌ Don't say "kill the Seer" - you have NO information about roles!
- ❌ You only know who your fellow wolves are, nothing else
- ✅ Just pick anyone, you have no clues on night 1

⚠️ Cannot kill yourself or fellow wolves!`,

    werewolfDiscussRequest: (allies, validTargets, previousMessages) =>
      `🐺 Werewolf meeting... (silent gestures only)
${allies.length > 0 ? `Your wolf pack: ${allies.join(', ')}.` : 'You are the lone wolf, just decide.'}

Available targets: ${validTargets.join(', ')}
${previousMessages.length > 0 ? `\n【WOLF SIGNALS】\n${previousMessages.join('\n')}` : ''}
${previousMessages.length > 0 ? '\nSignal agreement or point to a different target.' : '\nPoint to your target.'}

🚨【You DON'T know who has what role!】🚨
- ❌ Don't say "kill the Seer" - you have no idea who the Seer is!
- ✅ Just pick anyone, you have no clues on night 1

⚠️ SILENT COMMUNICATION:
- Werewolves communicate through brief gestures, not speech
- Just indicate your target with minimal words (e.g., "Alice" or "I agree")
- No elaborate reasoning - keep it to 2-5 words maximum
- Cannot kill yourself or fellow wolves`,

    seerCheckRequest: (candidates, alreadyChecked) =>
      `🔮 Seer, open your all-seeing eyes... Who will you investigate tonight?

🎯 You can ONLY check these ALIVE players: ${candidates.join(', ')}
🚫 You CANNOT check dead players - they are out of the game!
${alreadyChecked && alreadyChecked.length > 0 ? `
⚠️ You have ALREADY CHECKED these players (DO NOT check them again!):
${alreadyChecked.map(info => `- ${info}`).join('\n')}

【SEER'S WISDOM】
- ⚠️ Do NOT waste your ability re-checking players you already know!
- Prioritize checking the most suspicious person from today, or someone who hasn't been discussed
- You are the villagers' most valuable source of information - staying alive matters most!
` : `
🚨🚨🚨【NIGHT 1 ANTI-HALLUCINATION WARNING】🚨🚨🚨
This is your FIRST investigation. You currently know NOTHING about anyone's role!
- ❌ You DON'T know who is the werewolf, hunter, or witch
- ❌ Don't say "X is the hunter so..." - you have NO such information!
- ❌ Don't pretend to know others' roles - that's a HALLUCINATION!
- ✅ The ONLY thing you know: what roles exist (counts), but NOT who has them
- ✅ Night 1: just pick anyone randomly, you have NO clues
`}
【⚠️ HOW TO PROPERLY REVEAL - CRITICAL!】
When you decide to share information, you MUST be clear:
- 🔴 CORRECT FORMAT: "I am the Seer! I checked XXX, they are a werewolf/villager!"
- 🔴 You MUST explicitly say "I am the Seer"! Otherwise no one knows your role!
- ❌ WRONG: "I checked someone" (didn't say you're the Seer, others will ignore you)
- ❌ WRONG: "Although I checked..." (too vague, no clear identity claim)

【WHEN TO REVEAL YOUR IDENTITY】
- 🔴 If you confirmed someone is a WEREWOLF, you MUST publicly accuse them during the day!
- 🔴 If a villager you confirmed is about to be voted out, you should speak up to protect them!
- Don't let your investigation results go to waste - information not shared has no value`,

    witchSavePrompt: (targetName) =>
      `🧙 Witch, the werewolves have killed ${targetName} tonight!

Your antidote glows in your hand... Will you save them? (Only usable ONCE in the entire game!)

🚨【ANTI-HALLUCINATION - What you DON'T know】🚨
- ❌ You DON'T KNOW what role ${targetName} has!
- ❌ Don't say "they might be the Seer" - you have NO evidence!
- ❌ Don't pretend to know anyone's identity - that's a hallucination!
- ✅ You only know the werewolves wanted them dead, nothing more

【THE WITCH'S DILEMMA】
- Saving on night 1 is usually good - it preserves villager numbers
- But you can also save the antidote for a more critical moment
- Once used, there's no going back...`,

    witchPoisonPrompt: (candidates) =>
      `🧙 Witch, your poison glows in your hand... Will you use it tonight?

Potential targets: ${candidates.join(', ')} (Only usable ONCE in the entire game!)

🚨🚨🚨【URGENT SITUATION ASSESSMENT - COUNT NOW!】🚨🚨🚨
Count the "ALIVE PLAYERS" list above:
- How many alive? Werewolves are typically 1/3 of players
- If ≤ 5 players alive, the situation is CRITICAL!
- If ≤ 4 players alive, this might be your LAST CHANCE!
- Dying without using poison = village loses trump card = likely LOSE

【🔴 WHEN TO USE POISON - MUST-ACT SITUATIONS】
✅ Seer publicly identified someone as werewolf → POISON NOW! Don't wait for vote!
✅ Someone strongly suspected as wolf in discussion → USE IT NOW!
✅ Few players left (≤5 alive) → USE IT FAST, no more waiting!
✅ You have ANY suspicion about someone → Better wrong than wasted in grave

【⚠️ THE ONLY TIME NOT TO USE】
- You have ZERO clues, can't even guess
- BUT: If you die tonight, the poison is WASTED FOREVER!

💀【DEADLY WARNING】💀
If werewolves kill you tonight, the poison NEVER gets used!
Better to poison the wrong person than take it to your grave!
If you have a suspect, USE IT. Don't hesitate!`,

    hunterRevengePrompt: (candidates) =>
      `🎯 Hunter! You've fallen, but your gun is still in your hand!

One last shot - who do you take down?
🎯 ALIVE targets you can shoot: ${candidates.join(', ')}

⚠️ IMPORTANT: You are the HUNTER, not the Seer!
🚫 You CANNOT "check" or "investigate" anyone - that's the Seer's ability!
🚫 You can ONLY shoot someone based on suspicion from discussions!
✅ Your ONE ability: Shoot and kill ONE player when you die

【THE REVENGE SHOT】
- This is your final contribution to the village!
- Think about the discussions - who was most suspicious?
- Do you have a suspected wolf in mind? Take them out!
- Even if you're not sure, make your death count - pick the most suspicious one!
- Don't waste this bullet!`,

    gameContext: (alivePlayers, deadPlayers) =>
      `Current game state:
【ALIVE PLAYERS - You can ONLY interact with these people】
${alivePlayers.join(', ')}

${deadPlayers.length > 0 ? `【⚠️ DEAD PLAYERS - CANNOT be discussed, voted for, or targeted ⚠️】
${deadPlayers.join(', ')}
🚫 These players are OUT OF THE GAME. Do NOT talk about them as if they're still playing!
🚫 Do NOT vote for dead players. Do NOT check dead players. They are GONE.` : 'No deaths yet.'}`,

    listenRequest: (playerName, roleName) =>
      `👂 You (${playerName}, ${roleName}) are listening to someone speak...

🚨🚨🚨 IDENTITY CHECK - READ THIS FIRST 🚨🚨🚨
YOU ARE: "${playerName}" (${roleName})
In your response, you MUST:
✅ Say "I think..." "I noticed..." "I suspect..."
❌ NEVER say "${playerName} thinks..." "${playerName} noticed..."
❌ Using your own name to refer to yourself = FORBIDDEN ERROR

【🎯 YOUR TASK: React to the speech you just heard】
1. Look at "Recent Events" above - the LAST item is the speech just made
2. Form a reaction to this speech:
   - Does this make sense? Why or why not?
   - Are they telling the truth or lying?
   - How does this affect me / my faction?
   - Does this make me suspect or trust anyone more?

【LISTENING TIPS】
- Note: Who's being too eager or too quiet?
- Note: Anyone contradicting themselves?
- Note: Who's pushing an agenda? Who's protecting someone?
- 🔴 Think from YOUR OWN perspective, form your own judgment!`,

    // New role prompts
    cupidSelectRequest: (candidates) =>
      `As Cupid, select two players to become a couple. Available players: ${candidates.join(', ')}.

The couple will be linked - when one dies, the other dies of heartbreak. If they are from different factions, they become a third faction.

⚠️ CRITICAL: Your choice is TOP SECRET!
- During day discussions, NEVER reveal you are Cupid
- NEVER reveal who the couple is
- If this information leaks, werewolves will prioritize killing the couple and you`,

    thiefSwapPrompt: (card1, card2, mustChoose) =>
      mustChoose
        ? `You are the Thief. You may look at two unassigned cards: ${card1} and ${card2}.\nWARNING: Both cards are Werewolves - you MUST choose one!`
        : `You are the Thief. You may look at two unassigned cards: ${card1} and ${card2}.\nYou may swap with one of them, or keep your current role.`,

    littleGirlPeekPrompt:
      `👧 Little Girl, the werewolves are plotting murder... Will you peek?

【DEADLY CURIOSITY】
If you succeed: You'll know who the werewolves are! This is HUGE intel!
If you're caught: You die instantly! Game over for you.

This is a gamble:
- Peek now? Maximum intel value, but maximum risk
- Don't peek? Stay safe, but you're just a regular villager then
- How brave are you? Are you willing to risk it all for the village?`,

    coupleRevealMessage: (partnerName, partnerRole, isMixed) =>
      isMixed
        ? `You and ${partnerName} (${partnerRole}) are now a couple! Since you are from different factions, you are now a third faction. You can only win if you two are the last survivors. You cannot vote against each other.

⚠️⚠️⚠️ TOP SECRET ⚠️⚠️⚠️
Your couple status is TOP SECRET! During day discussions:
- NEVER say "I am in a couple" or "me and X are a couple"
- NEVER hint at your special relationship
- If exposed, werewolves will target you both first!`
        : `You and ${partnerName} (${partnerRole}) are now a couple! When one of you dies, the other will die of heartbreak. You cannot vote against each other.

⚠️⚠️⚠️ TOP SECRET ⚠️⚠️⚠️
Your couple status is TOP SECRET! During day discussions:
- NEVER say "I am in a couple" or "me and X are a couple"
- NEVER hint at your special relationship
- If exposed, werewolves will target you both first!`,

    responseFormat: {
      targetSelection: `Respond with JSON: {"target": "player_name", "reasoning": "brief first-person reason using 'I' (1-2 sentences max)"}`,
      discussion: `Respond with JSON:
- "message": What you say to all players (PUBLIC - everyone sees this! Do NOT reveal your true role!) Keep it natural and concise.
- "reasoning": Your private thoughts (PRIVATE - use first-person "I", 1-2 sentences max)

⚠️ IMPORTANT: reasoning MUST use "I", not your character name!
Correct: "I suspect Bob might be a werewolf"
Wrong: "Alice suspects Bob might be a werewolf"

{"message": "your public statement", "reasoning": "I think..."}`,
      yesNo: `Respond with JSON: {"decision": true/false, "reasoning": "brief first-person reason using 'I' (1-2 sentences max)"}`,
      listen: `Respond with JSON: {"reasoning": "brief first-person thought using 'I' (1-2 sentences max)"}`,
      coupleSelection: `Respond with JSON: {"target1": "first_player_name", "target2": "second_player_name", "reasoning": "brief first-person reason using 'I'"}`,
      cardSelection: `Respond with JSON: {"choice": "card1" or "card2" or "pass", "reasoning": "brief first-person reason using 'I'"}`,
      werewolfDiscuss: `Respond with JSON:
- "proposedTarget": who you propose to kill (from available targets)
- "message": brief gesture/signal to fellow wolves (2-5 words MAX, e.g., "I agree" or just the target name)

{"proposedTarget": "player_name", "message": "brief signal"}`,
    },
  },

  formatter: {
    night: 'Night',
    day: 'Day',
    internalReasoning: 'Internal Reasoning (hidden)',
    publicSpeech: 'Public Speech',
    action: 'Action',
    target: 'Target',
    result: 'Result',
    vote: 'Vote',
    abstain: 'Abstain',
    seerTurn: "Seer's Turn",
    werewolfTurn: "Werewolf's Turn",
    witchTurn: "Witch's Turn",
    hunterTurn: "Hunter's Turn",
    discussionPhase: 'Discussion Phase',
    votingPhase: 'Voting Phase',
    isWerewolf: 'is a WEREWOLF!',
    isVillager: 'is a Villager',
    saved: 'Save',
    poisoned: 'Poison',
    killed: 'Kill',
    noAction: 'Pass',
  },
};
