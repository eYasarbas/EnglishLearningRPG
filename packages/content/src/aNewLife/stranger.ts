import type { ConversationCard } from "@rpg/engine";
import { tell, beats, MERCHANT, merchant, trust, flag, reply, COME_HINTS, JOB_HINTS, LOST_HINTS } from "./kit";

export const theStranger: ConversationCard = {
  id: "ch1.the_stranger",
  title: "The Stranger",
  interaction: "conversation",
  tension: 2,
  priority: 10,
  requires: [],
  locationId: "village_road",
  cast: [MERCHANT],
  situation: "The player has just woken up near a village in Normandy in 1451, hungry and alone. A merchant offers work.",
  deflect: ["If asked why everyone speaks English, say that words can be dangerous here since the war."],
  openings: [{
    outcome:
      "The player wakes up beside a road in Normandy in 1451, cold and hungry, with ten silver coins and half of a wooden bird in a pocket. " +
      "A merchant with a cart stops, looks the player over, says that the player talked in their sleep, in English, and asks if the player is looking for work.",
    fallback: beats([
      tell("Cold mud. Grey sky. You wake up beside a road, and you don't know this place. In your pocket: ten silver coins, and half of a wooden bird."),
      tell("A cart stops. A man with a grey beard looks down at you."),
      merchant("suspicious", "You look lost, stranger. And you talk in your sleep, in English. That's a dangerous thing in Normandy."),
      merchant("neutral", "I need two strong arms today. Are you looking for work?"),
    ], ["Yes, I'm looking for...", "Where am I?", "What kind of work is it?"]),
  }],
  topics: [
    {
      id: "dont_understand", hint: "The player does not understand the merchant.",
      pattern: /\b(not|no) (\w+ )?understand\b|\bwhat do you mean\b|\bslowly\b|\brepeat\b|\b(say|tell) (it |that |me )*again\b|^(sorry |ok )?(what|pardon|excuse me|sorry|huh)\W*$/,
      replies: [reply("The merchant repeats his offer in very simple words.", [beats([
        merchant("neutral", "Slowly, then. I have work. You have no work. You come with me."),
      ], ["Yes, I...", "No, I...", "What is...?"])], { question: "Yes?" })],
    },
    {
      id: "sleep_talk", hint: "The player asks what they said in their sleep.",
      pattern: /\bwhat\b.*\b(say|said|talk|talked)\b.*\bsleep\b|\bwhat did i (say|talk)\b|\bin my sleep\b/,
      replies: [reply("The merchant heard the player say something about a blue door, twice.", [beats([
        merchant("suspicious", "Something about a blue door. You said it twice."), tell("You don't know any blue door. Or do you?"),
      ], LOST_HINTS)], { question: "Are you coming?" })],
    },
    {
      id: "where_to", hint: "The player asks where they are going.",
      pattern: /\bwhere (are|do|will|would) (we|you) (go|going|taking me|take me)\b|\bwhere we go(ing)?\b/,
      replies: [reply("They go to the market in the village, near the church.", [beats([
        merchant("neutral", "To the village. Near the church there is a market, and in the market there is work."),
      ], COME_HINTS)], { question: "Are you coming?" })],
    },
    {
      id: "bird", hint: "The player shows or mentions the half of a wooden bird from their pocket.",
      pattern: /\b(bird|wooden|toy|my pocket)\b/,
      replies: [reply("The merchant calls the bird a broken toy, but he looks at it a little too long.", [beats([
        tell("You show him the half bird. He looks at it a little too long."), merchant("suspicious", "A broken toy. Put it away."),
      ], LOST_HINTS)], { question: "Are you coming?" })],
    },
    {
      id: "no_memory", hint: "The player does not remember what happened or who they are.",
      pattern: /\b(not|no|never|lost my) (\w+ )?(remember|memory)\b|\bwhat happened\b|\bwho am i\b|\bnot know (my name|who i am)\b/,
      replies: [reply("The merchant finds it useful that the player remembers nothing.", [beats([
        merchant("neutral", "No memory? Good. Then you can't talk about me."), merchant("suspicious", "But you have two arms."),
      ], LOST_HINTS)], { question: "Are you coming?" })],
    },
    {
      id: "dream", hint: "The player thinks this is a dream, a joke, or not real.",
      pattern: /\b(dream|dreaming|joke|joking|not real|a film|a movie|a game)\b/,
      replies: [reply("The merchant answers dryly that his feet are too cold for a dream.", [beats([
        merchant("neutral", "If this is a dream, why are my feet so cold?"),
      ], LOST_HINTS)], { question: "Are you coming?" })],
    },
    {
      id: "trust", hint: "The player asks if the merchant or the work is honest, legal or safe.",
      pattern: /\b(trust|legal|illegal|honest|safe|thief|kill me|hurt me|police|guards?|(work|job) dangerous|(bad|dangerous) (man|person))\b/, unless: /\bi am (not )?a thief\b|\benglish\b/,
      replies: [reply("The merchant says that he pays and asks no questions, which is more than most people here do.", [beats([
        merchant("suspicious", "I pay, and I ask no questions. Most people here do neither."),
      ], JOB_HINTS)], { question: "Are you coming?" }), reply("The merchant says that honest men are poor, and he is not poor.", [beats([
        merchant("neutral", "Honest men walk. I have a cart."),
      ], JOB_HINTS)], { question: "Are you coming?" })],
    },
    {
      id: "bad_english", hint: "The player says that their English is not good.",
      pattern: /\benglish( \w+){0,3} (good|well|bad|little|enough)\b|\b(bad|little) english\b|\bnot speak (good |much )?english\b/,
      replies: [reply("The merchant does not mind the player's weak English. Sacks do not talk.", [beats([
        merchant("neutral", "Good enough. My sacks don't talk."),
      ], COME_HINTS)], { question: "Are you coming?" })],
    },
    {
      id: "why_english", hint: "The player asks why English is dangerous, or about the war or languages.",
      pattern: /\b(dangerous|danger|the war|english|englishm[ae]n|speak (turkish|french))\b/, unless: /\bi am (not english|turkish|dangerous)\b/,
      replies: [reply("The merchant explains quietly: the English lost the war here last year, and people remember.", [beats([
        tell("He looks at the empty road before he answers."),
        merchant("concerned", "The English lost the war here last year. People remember. So speak quietly."),
      ], COME_HINTS)], { question: "Are you coming?" }), reply("The merchant says it again: the war. A quiet person lives longer.", [beats([
        merchant("suspicious", "The war, stranger. I told you. Quiet people live longer."),
      ], COME_HINTS)], { question: "Are you coming?" })],
    },
    {
      id: "home", hint: "The player wants to go home, to a city, a doctor or to their family.",
      pattern: /\b(go|get|way|back|take me) (back )?home\b|\bmy (home|family|house|friend|phone|brother|sister|wife|husband)\b|\blooking for a (home|house)\b|\b(hospital|doctor|city|town)\b/, unless: /\bmoney\b/,
      replies: [reply("The merchant does not know the player's home. He knows only the way to the market.", [beats([
        merchant("neutral", "I don't know where that is. I know where the market is."),
      ], LOST_HINTS)], { question: "Are you coming?" })],
    },
    {
      id: "his_home", hint: "The player asks where the merchant comes from or lives.",
      pattern: /\bwhere (are|do|did) you (come |live|from)|\bwhere is your (home|house|village)\b/,
      replies: [reply("The merchant is always on the road. He comes from the last village.", [beats([
        merchant("neutral", "From the last village. And tomorrow, from this one."),
      ], LOST_HINTS)], { question: "Are you coming?" })],
    },
    {
      id: "where", hint: "The player asks where they are, or what year it is.",
      pattern: /\bwhere (am|are|is)\b|\bwhere (i am|we are)\b|\bwhat (is )?(this|the) (place|year|country|village|day|date)|\bwhat (place|year|country|day|time|is normandy)\b|\bwhich (country|year|village|place)\b|\bwhen (am|are|is)\b|\bi am lost\b|\bfrance\b|\bthis place\b|\bwoke up\b/,
      replies: [
        reply("The merchant says this is Normandy and the year is 1451, and wonders if the player hit their head.", [beats([
          merchant("surprised", "Normandy. The year is 1451. Did you hit your head?"),
        ], LOST_HINTS)], { question: "Well. Do you want the work?" }),
        reply("The merchant points at the village and says the player will find nothing else here for a day's walk.", [beats([
          merchant("neutral", "See that church? That's the village. After that, nothing, for a day."),
        ], LOST_HINTS)], { question: "Are you coming?" }),
      ],
    },
    {
      id: "who", hint: "The player asks who the merchant is or what he does.",
      pattern: /\bwho are you\b|\bwho you are\b|\byour (name|job)\b|\bwhat do you (do|sell)\b|\bare you (a|the) |\babout yourself\b|\bdo you know me\b|\bwho sent you\b|\bold are you\b/,
      replies: [
        reply("The merchant does not want to give his name.", [beats([
          merchant("suspicious", "A man with a cart. That's enough for today."),
        ], JOB_HINTS)], { question: "Do you want the work?" }),
        reply("The merchant still gives no name. He says he buys and sells, and that his name costs extra.", [beats([
          merchant("neutral", "I buy. I sell. I pay. My name costs extra."),
        ], JOB_HINTS)], { question: "Are you coming?" }),
      ],
    },
    {
      id: "too_weak", hint: "The player says that they are too weak, hurt or sick for heavy work.",
      pattern: /\bnot (strong|carry)\b|\b(weak|sick|ill|hurts?)\b|\b(my|a bad) (arms?|legs?|back|head)\b/, unless: /\bhurt you\b/,
      replies: [reply("The merchant looks at the player's arms and says that two arms are enough.", [beats([
        tell("He looks you up and down, like a horse in a market."), merchant("neutral", "Two arms, two legs. That's enough."),
      ], JOB_HINTS)], { question: "Are you coming?" })],
    },
    {
      id: "food", hint: "The player is hungry, poor, tired or cold, or asks for food or help.",
      pattern: /\b(hungry|food|bread|eat|meal|thirsty|water|cold|tired|sleep|help me|need (some )?help|looking for help|no (money|home|house|family)|poor|homeless|starving)\b/,
      replies: [
        reply("The merchant has no pity, but he promises food after the work.", [beats([
          merchant("neutral", "Everyone here is cold and hungry. Work first. Then you eat."),
        ], LOST_HINTS)], { question: "Are you coming?" }),
        reply("The merchant breaks off a small piece of old bread and throws it to the player. The rest comes after the work.", [beats([
          tell("He throws you a piece of bread. It is as hard as a stone."), merchant("neutral", "There. The rest comes after the work."),
        ], LOST_HINTS)], { events: [trust(1)] }),
      ],
    },
    {
      id: "pay", hint: "The player asks about the pay.",
      pattern: /\bhow much\b|\b(will|do|can) you pay\b|\b(pay|money|coins?|salary|price)\b/,
      replies: [reply("The merchant says they will talk about money in the village.", [beats([
        merchant("happy", "Still in the mud, and already talking about money. I like that. We do that in the village."),
      ], COME_HINTS)], { question: "Coming?" })],
    },
    {
      id: "work", hint: "The player asks what the work is, how hard or long it is, when it starts, or wants to know more.",
      pattern: /\b(what|which|kind|sort|tell me|more about|how (long|many|hard)|explain|is it)\b.*\b(work|job|do|carry|it|more|sacks?|hours?|need|hard|details)\b|\bwhen (will|do|can) (i|we) (start|begin)\b|\bwhat should i do\b/,
      unless: /\bwant from me\b|\bmean\b/,
      replies: [
        reply("The merchant explains the work: six heavy sacks, from the market to a warehouse, this morning.", [beats([
          merchant("neutral", "Six sacks. Heavy ones. From the market to a warehouse, now. You carry, I count."),
        ], JOB_HINTS)], { question: "Well?" }),
        reply("The merchant says it is only one morning and he has told enough.", [beats([
          merchant("suspicious", "One morning, two arms, no questions. That's the work."),
        ], JOB_HINTS)], { question: "Yes or no?" }),
      ],
    },
    {
      id: "why_me", hint: "The player asks why the merchant wants them, or why they should come.",
      pattern: /\bwhy (me|should i|do you (need|want)|are you asking)\b|\bwhat do you want\b/,
      replies: [reply("The merchant says the player is here and has two arms, and nobody else is on the road.", [beats([
        merchant("neutral", "You are here, you have two arms, and nobody will ask about you."),
      ], JOB_HINTS)], { question: "Are you coming?" })],
    },
    {
      id: "thinking", hint: "The player hesitates, wants to think, or is not sure.",
      pattern: /\b(think|not sure|maybe|perhaps|depends|wait|not know|yes and no)\b/,
      replies: [reply("The merchant tells the player to think while walking.", [beats([
        merchant("neutral", "Think with your feet. It's warmer."),
      ], COME_HINTS)], { question: "Are you coming?" })],
    },
    {
      id: "thanks", hint: "The player only thanks the merchant.",
      pattern: /^(ok |oh )?(thank you|thanks?)\b/,
      replies: [reply("The merchant wants to be thanked after the work.", [beats([
        merchant("neutral", "Thank me after the work."),
      ], COME_HINTS)], { question: "Are you coming?" })],
    },
    {
      id: "may_ask", hint: "The player says that they have a question, but does not ask it yet.",
      pattern: /\b(have|one|ask) (a |one |you |some |another )*(questions?|condition)\b|\bask (you )?something\b|\bi am listening\b/, unless: /\b(not|never) (\w+ ){0,2}questions?\b|\bgood condition\b/,
      replies: [reply("The merchant lets the player ask one question.", [beats([
        merchant("neutral", "Ask. Quickly."),
      ], ["What is in...?", "How much...?", "Where...?"])])],
    },
    {
      id: "introduces", hint: "The player says hello, thanks him, or tells their name or where they come from.",
      pattern: /^(hello|hi|hey|good (morning|day|evening))\b|\bmy name\b|\bi am (from|turkish|not (from|english)|a|an|\w+ from|teacher|student|doctor|engineer|worker|soldier|fine|good|well|strong)\b|\bi (come|came) from\b|\bnice to meet\b|\bhow are you\b/,
      replies: [reply("The merchant nods and tells the player not to say much about themselves here.", [beats([
        merchant("suspicious", "Good morning. Don't tell people here too much about yourself."),
      ], COME_HINTS)], { question: "Now, the work. Yes or no?" })],
    },
  ],
  pressed: reply("The merchant does not want more questions. He is losing patience and asks if the player wants the work.", [
    beats([merchant("concerned", "Enough questions. Are you coming, or not?")], COME_HINTS),
    beats([merchant("suspicious", "You ask, I answer, and the sun gets higher. Yes or no?")], COME_HINTS),
  ]),
  patience: {
    turns: 5,
    warning: reply("The merchant picks up the reins. He is leaving, and wants to hear a yes or a no.", [beats([
      tell("He picks up the reins. The horse lifts its head."), merchant("concerned", "I'm leaving, stranger. Say yes, or say no."),
    ], COME_HINTS)]),
    closing: reply("The merchant gives up and drives away without the player. A folded paper falls from his cart.", [beats([
      merchant("neutral", "No answer is also an answer."), tell("The cart rolls away. Something white falls from it into the mud."),
    ])], { ends: "refused" }),
  },
  reactions: [
    {
      id: "threat", when: { intents: ["threaten"] }, ends: "refused",
      events: [trust(-4), { type: "relationship_changed", npcId: MERCHANT, axis: "fear", delta: 3 }],
      ...reply("The player threatens the merchant. He steps back, calls the player a fool, and drives away. A folded paper falls from his cart.", [beats([
        tell("The merchant's hand moves to his knife. Then he laughs, but his eyes don't."),
        merchant("angry", "Last year people here killed Englishmen for less. Good luck, fool."),
        tell("The cart rolls away. Something white falls from it into the mud."),
      ])]),
    },
    {
      id: "rude", when: { tones: ["rude"] }, events: [trust(-2), flag("was_rude")],
      ...reply("The player is rude. The merchant is not impressed, but he still needs a worker and asks once more, coldly.", [
        beats([merchant("neutral", "Maybe. And you are the one in the mud. Do you want the work or not?")], ["I'm sorry. I...", "Yes, I want...", "No, I don't..."]),
        beats([merchant("angry", "Careful. I can find another pair of arms.")], ["I'm sorry. I...", "Yes, I'll come.", "No, thank you."]),
      ]),
    },
    {
      id: "accepts", when: { intents: ["accept"] }, ends: "interested", events: [trust(1)],
      ...reply("The player wants the work. The merchant nods and leads the player to the market, where the sacks are waiting.", [beats([
        merchant("happy", "Good. You don't waste time."),
        tell("You follow his cart into the village. People stop talking when you pass."),
      ]), beats([
        merchant("neutral", "Good. You ask first, and then you work. I can live with that."),
        tell("You follow his cart into the village. People stop talking when you pass."),
      ]), beats([
        merchant("happy", "Finally! My horse was falling asleep."),
        tell("You follow his cart into the village. People stop talking when you pass."),
      ])]),
    },
    {
      id: "refuses", when: { intents: ["refuse", "leave"] }, ends: "refused",
      ...reply("The player says no. The merchant shrugs and drives on. A folded paper falls from his cart.", [beats([
        merchant("neutral", "As you like. Hunger will change your mind."),
        tell("The cart rolls away. Something white falls from it into the mud."),
      ])]),
    },
    {
      id: "names_price", when: { intents: ["offer"] },
      ...reply("The player already names a price. The merchant is amused and says they will talk about money in the village, if the player comes.", [
        beats([merchant("happy", "Still in the mud, and already naming a price! We talk about money in the village. Are you coming?")], COME_HINTS),
        beats([merchant("neutral", "Money comes later. First your feet. Are you coming?")], COME_HINTS),
      ]),
    },
    {
      id: "asks", when: { intents: ["ask"] },
      ...reply("The merchant has no answer to that question, or does not want to give one.", [
        beats([merchant("neutral", "Ask me on the road.")], COME_HINTS),
        beats([merchant("suspicious", "I sell salt, not answers.")], COME_HINTS),
        beats([merchant("concerned", "That's a question for a priest.")], COME_HINTS),
      ], { question: "Are you coming?" }),
    },
    {
      id: "unclear",
      ...reply("The merchant cannot tell if that was a yes or a no. He asks for a clear answer.", [
        beats([merchant("neutral", "Is that a yes? I can't tell.")], COME_HINTS),
        beats([merchant("suspicious", "Many words, no answer. Do you want the work?")], COME_HINTS),
        beats([merchant("concerned", "Yes or no, stranger. It's a small word.")], COME_HINTS),
      ]),
    },
  ],
  outcomes: { interested: [flag("met_merchant")], refused: [flag("refused_job")] },
};
