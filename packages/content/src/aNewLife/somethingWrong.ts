import type { ConversationCard } from "@rpg/engine";
import { tell, beats, MERCHANT, merchant, trust, flag, reply, WARM_SACK, ROLF_WATCHES } from "./kit";
import { theList } from "./list";

export const somethingWrong: ConversationCard = {
  id: "ch1.is_something_wrong",
  title: "Is Something Wrong?",
  interaction: "conversation",
  tension: 5,
  priority: 10,
  requires: [{ done: theList.id }],
  locationId: null,
  cast: [MERCHANT],
  situation: "The merchant asks the player if something is wrong. The player may hide what they know, or talk about the sacks and the list.",
  deflect: [],
  openings: [
    {
      when: [{ flag: "found_the_line" }],
      outcome: "The merchant is back. He looks at the list in the player's hand, then at the player's face, and asks if something is wrong.",
      fallback: beats([
        tell("A shadow falls on the paper. He is back."), tell("He looks at the list. Then he looks at your face."),
        merchant("suspicious", "Is something wrong?"),
      ], ["No, nothing. I'm...", "Why does a sack need...?", "Who is in...?"]),
    },
    {
      outcome: "The merchant noticed that the player heard the small sound. He asks if something is wrong.",
      fallback: beats([
        tell("You heard it. And he saw that you heard it."), merchant("suspicious", "Is something wrong?"),
      ], ["No, nothing. I'm...", "I heard something in...", "What was that...?"]),
    },
  ],
  topics: [
    {
      id: "cant_read", hint: "The player says that they cannot read.",
      pattern: /\b(can not|not know how to|never learned to|could not) read\b|\bnot understand (the|this|your) (list|paper|words?)\b/, unless: /\b(water|twice)\b/,
      replies: [reply(
        `The player says they cannot read. The merchant likes that. ${WARM_SACK.outcome}`,
        [beats([merchant("neutral", "Good. People who can't read live longer."), ...WARM_SACK.beats])], { ends: "covered" })],
    },
    {
      id: "silence_costs", hint: "The player wants money for keeping quiet or for going on.",
      pattern: /\b(coins?|money|silver|costs?|price|pay me)\b/, unless: /\bnot (want|need) (your |any |the )?(money|coins?)\b|\bwhen\b|\b(guards?|soldiers|police|truth)\b|^(no\W+)?nothing\b/,
      replies: [reply(
        `The player wants money for silence. The merchant understands that at once and pays two coins. ${WARM_SACK.outcome}`,
        [beats([merchant("neutral", "So you have a price too. Good. I know people with a price."), tell("He puts two coins in your hand and closes your fingers."), ...WARM_SACK.beats])],
        { ends: "bought", events: [{ type: "money_changed", amount: 2, reason: "kept quiet" }] })],
    },
    {
      id: "wants_out", hint: "The player wants to leave or stop the work.",
      pattern: /\bi (want to|will|am going to|must|have to|need to) (leave|go( home| away)?|stop|quit)\W*$|\bi am (leaving|going)\W*$|\bnot want (to (do|carry) )?(this|the|your|that|it|them)( (job|work|sacks?))?\W*$|\b(good ?bye|i quit)\b/,
      unless: /\bgo to (work|the warehouse)\b/,
      replies: [reply(
        `The player wants to leave. The merchant does not allow it now and points at the sacks. ${WARM_SACK.outcome}`,
        [beats([tell("He puts his arm in front of you."), merchant("angry", "Nobody leaves now. First the sacks."), ...WARM_SACK.beats])], { ends: "covered" })],
    },
    {
      id: "open_it", hint: "The player wants to open the sack or look inside.",
      pattern: /\bopen\b|\b(look|see) (in|inside|into)\b|\bshow me\b/, unless: /\b(not|never) (\w+ )?open\b/,
      replies: [reply(
        `The player wants to open the sack. The merchant forbids it. ${ROLF_WATCHES.outcome}`,
        [beats([tell("He stops smiling."), merchant("angry", "Touch it, and you lose the hand."), ...ROLF_WATCHES.beats])], { ends: "confronted" })],
    },
    {
      id: "accuses", hint: "The player says that something is wrong, calls him a bad man, wants the guards, or wants someone to be free.",
      pattern: /\b(guards?|soldiers|police|let (him|her|them|it|the \w+) (go|out)|you (are )?(a |an )?(\w+ )?(monster|bad|evil|thief|liar|lying|lie|hide|hiding)|not (fine|ok|good|all right|right)|(is|are) (very |not )?(strange|wrong)|truth|secret|bad man|(a |big )problem|something (is )?wrong|scared|afraid)\b|^(yes|yeah|yep)([, ]+(sir|there is|it is|very|a lot|i think so|i think))*\W*$/,
      unless: /^(no|nope)\b(?!.*\b(but|you|guards?|truth|secret|let|strange|wrong|not right)\b)|\b(nothing|not) (is )?wrong\b|^(what|is something|is anything) (is )?wrong\b|\bno problem\b|\bnot a problem\b|\bmy (\w+ )?\w+ (is|are) not\b|^(?!.*\b(you|guards?|truth|secret)\b).*\?|\b(not|never) (\w+ ){0,2}(afraid|scared|problem)\b|\bnot (think|see|feel|know|find) (\w+ ){0,2}wrong\b|\bare you (afraid|scared)\b|\bproblem with my\b|\bdo you have a (big )?problem\b|\b(road|weather|village|day|horse) (is|are)\b|^(yes|yeah|yep)\b.*\b((?<!not )(fine|good|ok|all right|ready)|nothing|help|tired|hungry)\b|^i am (?!not\b).*\b(fine|ok)\b|\b(list|read|water|heard?|noise|voice|who is|someone|somebody|child)\b/,
      replies: [reply(
        `The player says openly that something is wrong. The merchant stops smiling and warns the player. ${ROLF_WATCHES.outcome}`,
        [beats([tell("He stops smiling."), merchant("suspicious", "Be careful with your next word."), ...ROLF_WATCHES.beats])], { ends: "confronted" })],
    },
    {
      id: "heard", hint: "The player heard or saw something, or thinks someone is in the sack.",
      pattern: /^what was (that|it)\W*$|\b(noise|sound|voice|whisper\w*|heard?|mov(e|es|ed|ing)|alive|someone|somebody|who|person|child|kid|boy|girl|hand|crying|(saw|see) (something|it)|something (is )?(in|inside))\b/,
      unless: /\b(not|never) (\w+ )?(hear|heard|see)\b|\bheard nothing\b|\bwho are you\b/,
      replies: [reply(
        `The player heard or saw something in the sacks. The merchant says that good ears are bad luck. ${ROLF_WATCHES.outcome}`,
        [beats([tell("He stops smiling."), merchant("suspicious", "You have good ears. That is bad luck."), ...ROLF_WATCHES.beats])], { ends: "confronted" })],
    },
    {
      id: "confront", hint: "The player talks about the list, the water, or what is in the sacks.",
      pattern: /\b((why|needs?|for|grain|sack|drink).* water|water (for|in)|twice a day|(lists?|paper|line)\b.*\b(strange|wrong|odd|weird|funny|not|says?|why)|(strange|wrong|odd|weird|what|why|saw|something|problem|questions?)\b.*\b(list|paper|line)|i (can )?read|(in|inside|open|last|that) (the |a |last |that |this )*sacks?|what is (inside|in)|grain)\b/,
      unless: /^(no|nope|nothing)\b(?!.*\b(water|sacks?|twice|who|why|but|strange|odd|weird|not right|i (can )?read)\b)|^(no\W+)?nothing\b(?!.*\b(water|twice|who|why|but|strange|odd|weird|not right)\b)|\bi (will|did|do|would|can) not (open|look|touch)\b|\b(not|never) (\w+ )?read\b|\bnot (think|see) (\w+ ){0,2}wrong\b|\bjust (reading|read)\b|\b(can|could|may) (i|we) (drink|have|get) (some |a |any )?water\b|\bgive me (some )?water\b|\bnot know (anything )?about\b|\bnot (the |my )?(list|paper)\b|^i (need|want) (some )?water/,
      replies: [reply(
        `The player shows that they read the list. The merchant stops smiling and says so. ${ROLF_WATCHES.outcome}`,
        [beats([tell("He stops smiling."), merchant("suspicious", "So you can read."), ...ROLF_WATCHES.beats])], { ends: "confronted" })],
    },
    {
      id: "calm", hint: "The player says that nothing is wrong, or hides what they know.",
      pattern: /\b(i (will|did|do|would|can) not (open|look|touch)|nothing|no problem|everything (is )?(fine|ok|good|perfect|all right)|never mind|all (is )?(good|ok|fine|right)|(it|that) is (ok|fine|all right)|i am (just |very |only )?(fine|ok|good|ready|tired|hungry|reading)|(did|do|have|can) not (hear|see|heard|seen|know)|not wrong|not (think|see|feel|know|find) (\w+ ){0,2}wrong|not have (a |any )?problems?|not afraid|(list|paper) is (fine|ok|good|all right)|here is (your|the) (list|paper)|not at all|(help|carry) (you|the|them)|let us (go|work|start|carry)|not really|not my (business|problem)|just (read|reading))\b|^no\W*(sir|sorry)?\W*$|^(sorry )?(no|nope|of course not|not at all)\b(?!.*\?)|^(i am |yes |yes, )?(fine|ok|good|all good)\W*$/, unless: /\blet (him|her|them) (go|out)\b|\byou are (a |an )?(\w+ )?(liar|thief|monster|lying)\b/,
      replies: [reply(
        `The player hides what they know. The merchant says good, but does not believe it. ${WARM_SACK.outcome}`,
        [beats([merchant("neutral", "Good."), tell("He doesn't believe you. But the sun is high, and he has no time."), ...WARM_SACK.beats])], { ends: "covered" })],
    },
  ],
  pressed: reply("The merchant waits for an answer.", [
    beats([merchant("suspicious", "Well?")]), beats([merchant("suspicious", "I'm still waiting.")]),
  ]),
  patience: {
    turns: 2,
    warning: reply("That was no answer. The merchant comes one step closer and asks again if something is wrong.", [beats([
      tell("He comes one step closer."), merchant("suspicious", "That's not an answer. Is something wrong?"),
    ], ["No, nothing. I'm...", "I heard...", "Why does...?"])]),
    closing: reply(
      `The merchant looks at the player for a long time and decides to let it go. ${WARM_SACK.outcome}`,
      [beats([tell("He looks at you for a long time."), merchant("neutral", "Strange people, the English. Come. The sacks."), ...WARM_SACK.beats])],
      { ends: "covered" }),
  },
  reactions: [
    {
      id: "attack", when: { intents: ["threaten"] }, ends: "confronted",
      ...reply("The player threatens the merchant. He takes one step back, right against the sacks. A small hand comes out of a sack and takes hold of his coat. He pulls himself free and calls his strong man Rolf, who will walk behind the player. Do not say whose hand it is.", [beats([
        tell("He takes one step back. Now the sacks are right behind him."), merchant("concerned", "Easy. Easy, stranger."),
        tell("Then he looks down. Five small fingers are holding his coat. He pulls it free."),
        merchant("angry", "Rolf! Walk behind this one. All the way to the warehouse."),
      ])]),
    },
    {
      id: "asks", when: { intents: ["ask"] },
      ...reply("The player answers with a question. The merchant does not like that and asks again if something is wrong.", [
        beats([merchant("suspicious", "I ask, you answer. Is something wrong?")]),
        beats([merchant("concerned", "You look at the sacks when you talk. Why?")]),
      ]),
    },
    {
      id: "says_little",
      ...reply("The merchant gets no clear answer and waits.", [
        beats([merchant("suspicious", "That's not an answer.")]), beats([merchant("suspicious", "Well?")]),
      ]),
    },
  ],
  outcomes: { covered: [flag("hid_it")], bought: [flag("took_hush_money")], confronted: [flag("confronted"), trust(-2)] },
};
