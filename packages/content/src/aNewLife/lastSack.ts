import type { Beat, Expression } from "@rpg/contracts";
import type { Condition, ConversationCard, Reply, Topic } from "@rpg/engine";
import { beats, flag, MERCHANT, merchant, reply, say, sound, tell } from "./kit";

const PERRIN = "perrin_01";
const perrin = (expression: Expression, text: string) => say(PERRIN, expression, text);

/** For good pay the merchant wants his man at the door. */
export const ROLF_COMES: Condition[] = [{ flag: "hired" }, { var: "agreed_pay", min: 5 }];
const BLOCKED: Condition[] = [...ROLF_COMES, { flag: "way_out", is: false }];
/** The paper is still in the player's pocket, and they know what it means. */
const PROOF: Condition[] = [{ flag: "found_the_line" }, { flag: "gave_it_back", is: false }, { flag: "sold_it", is: false }];
const NO_PROOF: Condition[] = [{ anyOf: [{ flag: "found_the_line", is: false }, { flag: "gave_it_back" }, { flag: "sold_it" }] }];

const HINTS = ["Who put you...?", "We can go to...", "I can't help you, because..."];
const WHERE_TO = ["We can go to...", "Let's run to...", "I'll tell the..."];
const DOOR = ["Is there another...?", "I'll tell Rolf that...", "Wait here. I..."];

const to = (locationId: string) => ({ type: "location_changed", locationId }) as const;
const end = (ends: string, outcome: string, list: Beat[], place?: string): Reply =>
  reply(outcome, [beats(list)], { ends, ...(place && { events: [to(place)] }) });
const topic = (id: string, hint: string, pattern: RegExp, replies: Topic["replies"], more: Partial<Topic> = {}): Topic => ({ id, hint, pattern, replies, ...more });

const YES = /^(yes|yeah|yep|ok|sure|of course|i do(?! not)|i am sure|i have to|i must)\b(?!.*\bbut\b)/;
/** Somewhere, but he does not say where. */
const COME_ON = /\b(follow me|come (with me|on)|get out|(let us|we (can|must|should|will|have to|need to)) (go|leave|hide|move)|take you|save you|hide)\b|^(ok )?(go|leave|hide|now)\W*$/;
const RUN = /\b(run|running|escape|road|forest|woods|outside|rouen|home|far|away|(to|find) your mother)\b/;
const LEAVING = new RegExp(`${COME_ON.source}|${RUN.source}|\\b(church|priest|father martin|inn|jeanne|room)\\b`);
/** A question about the boy or the way is not a decision yet. */
const ONLY_ASKS = /^(do|can|could|are|did|will) you\b|^(is|where|what|who|why|how)\b/;
/** The player does not want to help. */
const GOES = /\b(can not|not want to|will not|not going to) help\b|\b(go|get|climb) back\b|\bback in(to)?\b|\bstay (there|in)\b|\bclose (the|your) sack\b|\b(want|take) (the |my )?(money|coins)\b|\bnot my (problem|business)\b|\bleave (you|him)\b|\bi (must|have to|want to|should|need to|will) (go|leave|work)( now)?\W*$|\bgood ?bye\b/;
const STAYS = /\bnot (\w+ ){0,2}(leave (you|him)|close)\b|\bnever leave\b/;

const GUARDS_YES = end("guards_yes", "The player shows the guards the merchant's paper. They read it, find the boy, and tie the merchant's hands. The merchant says that somebody will ask for his money back.", [
  tell("The guard hears your English and puts a hand on his knife. Then you give him the paper."),
  tell("He reads it twice. He looks at the last sack. Then he shouts for the others."),
  merchant("angry", "You cost me two hundred coins, stranger. Somebody will want them back."),
  perrin("happy", "He didn't look back at me. He was afraid of you!"),
], "village_street");
const GUARDS_NO = end("guards_no", "The player has no proof. The guards hear only a foreigner with English words, and lock the player up. Through the window the player sees the cart leave.", [
  tell("The guard hears your English before he hears your words. You have no paper to show him."),
  sound("A heavy door. A key."), tell("You are on the wrong side of it. Through the small window you see the cart leave."),
  tell("There is something new in your pocket: the other half of the bird. When did he do that?"),
], "cell");
const DELIVERED = end("delivered", "The player leaves the boy in the sack and takes the pay. The merchant is pleased. Later the player finds both halves of the bird in their pocket.", [
  tell("You close the sack. He doesn't shout. That is the worst part."),
  merchant("happy", "No questions, no noise. Here is the rest of your money. I like you."),
  tell("The coins are cold. In your pocket the bird isn't half any more. He gave you his half."),
], "village_market_empty");
const LEFT = end("left", "The player walks away from the cart. At night a cart drives past, and in the morning both halves of the bird are in the player's pocket.", [
  tell("You walk away. He doesn't shout. That is the worst part."),
  sound("Wheels in the dark, faster and faster. Then nothing."),
  tell("In your pocket the bird isn't half any more. He gave you his half."),
], "village_road");

/** The boy in the sack. Every way out of this scene is a different end of the chapter. */
export const theLastSack: ConversationCard = {
  id: "ch1.the_last_sack",
  title: "The Last Sack",
  interaction: "conversation",
  tension: 5,
  priority: 10,
  requires: [{ anyOf: [{ done: "ch1.is_something_wrong" }, { done: "ch1.he_comes_back" }] }],
  locationId: null,
  cast: [PERRIN, MERCHANT, "martin_01", "jeanne_01"],
  situation:
    "A boy, Perrin, comes out of the last sack. The player decides what happens to him: bring him to the church or the inn, run away with him, " +
    "tell the guards, or leave him there.",
  deflect: [],
  misheard: {
    askBack: reply("The boy did not understand the player and asks what they mean.", [
      beats([perrin("concerned", "I don't understand. Please, say it again.")]), beats([perrin("concerned", "What? Quick, before he comes.")]),
    ]),
    unfinished: reply("The player stopped in the middle of a sentence. The boy waits.", [beats([perrin("concerned", "And then? Say it, quick.")])]),
    notEnglish: reply("The player spoke a language that the boy does not know.", [beats([perrin("surprised", "Is that a secret language? I only know English and French.")])]),
  },
  openings: [
    {
      when: ROLF_COMES,
      events: [to("warehouse"), { type: "fact_revealed", factId: "child_in_sack", knowerId: "player" }],
      outcome: "The player brings the sacks to the dark warehouse. The merchant's man Rolf stands at the front door. The last sack opens from the inside. A boy, Perrin, comes out with half of a wooden bird. He sees the player's half.",
      fallback: beats([
        tell("The warehouse is dark and smells of salt. Good pay has a price: big Rolf came too. He stands at the front door, and he fills it."),
        tell("You put the last sack down behind the barrels. It opens from the inside."),
        tell("A boy, maybe nine years old. In his hand is half of a wooden bird."),
        perrin("concerned", "Don't shout. Please. You have my bird. Are you the one?"),
      ], HINTS),
    },
    {
      when: [{ flag: "hired" }],
      events: [to("warehouse"), { type: "fact_revealed", factId: "child_in_sack", knowerId: "player" }],
      outcome: "The player brings the sacks to the dark warehouse. Nobody watches, because the player was cheap. The last sack opens from the inside. A boy, Perrin, comes out with half of a wooden bird. He sees the player's half.",
      fallback: beats([
        tell("The warehouse is dark and smells of salt. Nobody watches you. You were cheap, so he thinks you are stupid."),
        tell("You put the last sack down. It opens from the inside."),
        tell("A boy, maybe nine years old. In his hand is half of a wooden bird."),
        perrin("concerned", "Don't shout. Please. You have my bird. Are you the one?"),
      ], HINTS),
    },
    {
      events: [to("inn_yard"), { type: "time_advanced", slots: 2 }, { type: "fact_revealed", factId: "child_in_sack", knowerId: "player" }],
      outcome: "Evening. The merchant's cart stands behind the inn, and he is inside. The last sack opens from the inside. A boy, Perrin, comes out with half of a wooden bird. He sees the player's half.",
      fallback: beats([
        tell("Evening. His cart stands behind the inn. He is inside, and you can hear him laugh."),
        tell("The last sack opens from the inside."),
        tell("A boy, maybe nine years old. In his hand is half of a wooden bird."),
        perrin("concerned", "Don't shout. Please. You have my bird. Are you the one?"),
      ], HINTS),
    },
  ],
  topics: [
    topic("dont_understand", "The player does not understand the boy.", /\b(not|no) (\w+ )?understand\b|\bwhat do you mean\b|\bslowly\b|\b(say|tell) (it |that |me )*again\b|^(sorry |ok )?(what|pardon|sorry|huh)\W*$/, [
      reply("The boy says it in simpler words: the merchant is bad, and they have to go.", [beats([perrin("concerned", "He is bad. I am scared. We go. Now. Yes?")], WHERE_TO)]),
    ]),
    // Answers to what he asked a moment ago.
    topic("sure_guards", "The player still wants to tell the guards.", YES, [GUARDS_YES], { replyTo: "guards", when: PROOF }),
    topic("sure_guards_no_proof", "The player still wants to tell the guards.", YES, [GUARDS_NO], { replyTo: "guards_no_proof", when: NO_PROOF }),
    topic("sure_deliver", "The player confirms that they leave the boy.", YES, [DELIVERED], { replyTo: "deliver", when: [{ flag: "hired" }] }),
    topic("sure_leave", "The player confirms that they leave the boy.", YES, [LEFT], { replyTo: "leave_him", when: [{ flag: "hired", is: false }] }),
    ...["deliver", "leave_him", "guards", "guards_no_proof"].map((id) =>
      topic(`not_${id}`, "The player changes their mind.", /^(no|never|of course not)\b/, [
        reply("The player changes their mind. The boy asks where they go.", [beats([perrin("happy", "I knew it. The one with the bird doesn't leave."), perrin("concerned", "So where do we go?")], WHERE_TO)]),
      ], { replyTo: id, unless: new RegExp(`${LEAVING.source}|${GOES.source}`) })),
    // What the player can ask.
    topic("who", "The player asks who the boy is, or how old he is.", /\bwho are you\b|\byour name\b|\bhow old\b|\bwho is (he|this|there)\b/, [
      reply("He is Perrin. He is nine, or almost.", [beats([perrin("neutral", "Perrin. I'm nine. Almost.")], HINTS)]),
    ]),
    topic("why", "The player asks why he is in the sack, who put him there, or what the merchant wants.", /\bwhy\b.*\b(you|he|sack|here|merchant)\b|\bwho (put|did|took|has)\b|\bwhat (happened|does he want|did he do|are you doing)\b|\bhow (did|long|come)\b|\bwhat is (going on|happening)\b|\bin (the|a|that) sack\b/, [
      reply("His father was an English captain. Somebody in Rouen pays two hundred coins for him.", [beats([
        perrin("sad", "My father was an English captain. Somebody in Rouen pays two hundred coins for me."), perrin("concerned", "I don't know if they are friends."),
      ], HINTS)]),
    ], { unless: /\b(go|run|come|help)\b.*\b(church|inn|with me)\b|\b(go|get|climb|stay)\b.*\b(back|in|into)\b/ }),
    topic("bird", "The player asks or talks about the wooden bird.", /\b(bird|half|wooden|the one)\b/, [
      reply("His mother cut the bird in two. The person with the other half would come and help him.", [beats([
        perrin("happy", "My mother cut it in two. She said: the one with the other half will come."), tell("You don't remember any mother, or any promise. But the halves fit."),
      ], HINTS)]),
    ]),
    topic("mother", "The player asks where his mother or family is.", /\b(mother|father|parents|family|mum|mom|dad)\b/, [
      reply("His mother is in Rouen, behind a blue door.", [beats([perrin("sad", "My mother is in Rouen. Behind a blue door. That's all I know.")], WHERE_TO)]),
    ], { unless: /\bfather martin\b|\b(take|bring|go|run) (you )?to\b|\bfind\b/ }),
    // The door.
    topic("back_door", "The player looks for or knows another door.", /\b(back|other|another|second|small) (door|way|exit)\b|\bbroken lock\b|\bbehind the barrels\b|\bcolette\b/, [
      reply("The player remembers the small back door with the broken lock. It opens. Now they can leave.", [beats([
        tell("Colette's door! It is there, behind the barrels. The lock falls into your hand."), perrin("surprised", "You knew! Where do we go?"),
      ], WHERE_TO)], { events: [flag("way_out")] }),
    ], { when: [...BLOCKED, { flag: "knows_back_door" }] }),
    topic("no_back_door", "The player looks for another door.", /\b(back|other|another|second|small) (door|way|exit)\b|\bwindow\b/, [
      reply("The player finds only walls and barrels. If there is another door, somebody else knows it.", [beats([
        tell("You look, but it's too dark. Walls, barrels, salt. If there is another door, nobody told you."), perrin("concerned", "Then the big man has to go away."),
      ], ["I'll tell Rolf that...", "Hey, Rolf! The merchant...", "Let's go to..."])]),
    ], { when: [...BLOCKED, { flag: "knows_back_door", is: false }] }),
    topic("soup", "The player tells Rolf about the soup.", /\b(soup|food|jeanne|hungry)\b/, [
      reply("The player tells Rolf that there is soup at the inn. He runs. The door is free.", [beats([
        tell("\"Rolf,\" you say, \"Jeanne has fresh soup.\" You have never seen a big man run so fast."), perrin("happy", "Is it always so easy? Where do we go?"),
      ], WHERE_TO)], { events: [flag("way_out")] }),
    ], { when: [...BLOCKED, { flag: "knows_rolf" }] }),
    topic("distract", "The player sends Rolf away, calls him, lies to him or makes a noise.", /\b(tell|talk to|speak to|call|ask|send|hey|hello)\b.*\b(rolf|him|the (big )?man)\b|\brolf\b.*\b(merchant|boss|horse|cart|fire|go|come|outside|wants|needs|call\w*)\b|\bthe merchant (wants|needs|is calling|calls)\b|\b(noise|throw|stone|fire|distract)\b|^rolf\b/, [
      reply("The player tells Rolf that the merchant wants him. He thinks for a long time, and then he goes. The door is free, but not for long.", [beats([
        tell("You tell Rolf that the merchant is calling him. He thinks. It takes a long time. Then he goes."), perrin("concerned", "He'll be back soon. Where do we go?"),
      ], WHERE_TO)], { events: [flag("way_out")] }),
    ], { when: BLOCKED, unless: /\bwho is\b/ }),
    // What the player can do. A sad end is asked about twice.
    topic("guards", "The player wants to tell the guards or the police.", /\b(guards?|police|soldiers)\b/, [
      reply("The boy says that the guards drink with the merchant. But the player has his paper. He asks if the player wants to try.", [beats([
        perrin("concerned", "The guards drink with him! But you have his paper. Do you want to try?"),
      ], ["Yes, I'll show them...", "No, let's go to...", "Do you know...?"])]),
      GUARDS_YES,
    ], { when: PROOF }),
    topic("guards_no_proof", "The player wants to tell the guards or the police.", /\b(guards?|police|soldiers)\b/, [
      reply("The boy says that the guards drink with the merchant and do not like English words, and the player has nothing to show them. He asks if the player really wants that.", [beats([
        perrin("concerned", "The guards drink with him. And you have nothing to show them. Do you really want that?"),
      ], ["Yes, because...", "No, let's go to...", "Do you know...?"])]),
      GUARDS_NO,
    ], { when: NO_PROOF }),
    topic("deliver", "The player will not help, wants the money, or tells the boy to go back into the sack.", GOES, [
      reply("The boy does not cry. He asks if the player really leaves him.", [beats([
        tell("He doesn't cry. He only looks at your half of the bird."), perrin("sad", "So you are leaving me here?"),
      ], ["Yes, because...", "No, we can go to...", "I don't know what..."])]),
      DELIVERED,
    ], { when: [{ flag: "hired" }], unless: STAYS }),
    topic("leave_him", "The player will not help, or walks away.", GOES, [
      reply("The boy does not cry. He asks if the player really leaves him.", [beats([
        tell("He doesn't cry. He only looks at your half of the bird."), perrin("sad", "So you are leaving me here?"),
      ], ["Yes, because...", "No, we can go to...", "I don't know what..."])]),
      LEFT,
    ], { when: [{ flag: "hired", is: false }], unless: STAYS }),
    topic("rolf", "The player asks who the man at the door is.", /\bwho is (that|the|this|he|rolf)\b/, [
      reply("He is the merchant's man. He is strong, but not clever.", [beats([perrin("concerned", "The merchant's man. Strong, but not clever. Tell him something, and he believes it.")], DOOR)]),
    ], { when: BLOCKED }),
    topic("how", "The player does not know how to get past Rolf.", /\bnot know\b|\bhow\b|\bwhat (can|do|should|will) (we|i)\b|\bno idea\b|\bwait\b/, [
      reply("The boy says that Rolf believes everything, so the player can call him away.", [beats([perrin("concerned", "Call him. Say that the merchant needs him. Or is there another door?")], DOOR)]),
    ], { when: BLOCKED }),
    topic("blocked", "The player wants to leave with the boy, but Rolf is at the door.", LEAVING, [
      reply("They cannot leave: Rolf fills the front door. The boy asks for another way.", [beats([
        tell("You look around the barrels. Rolf is still at the front door. Your good pay is standing there with him."), perrin("concerned", "Not past him! Is there another way? Or can you send him away?"),
      ], DOOR)]),
      reply("Rolf is still at the door. The boy says that somebody has to call him away.", [beats([perrin("concerned", "He is still there. Tell him something. Anything!")], DOOR)]),
      reply("Rolf hears a horse outside and goes to look. The door is free, but not for long.", [beats([
        sound("Outside, the merchant's horse screams."), tell("Rolf turns around and goes to look. The door is free."), perrin("concerned", "Now! Where do we go?"),
      ], WHERE_TO)], { events: [flag("way_out")] }),
    ], { when: BLOCKED, unless: ONLY_ASKS }),
    topic("wait", "The player tells the boy to wait or to stay here, and promises to come back.", /\b(wait|stay (here|quiet)|come back|be back|return)\b/, [
      reply("The boy does not want to wait. Everybody says that they come back.", [beats([perrin("sad", "Everybody says that. Nobody comes back. Together, or not at all.")], WHERE_TO)]),
    ]),
    topic("fight", "The player wants to talk to the merchant or fight him.", /\b(talk|speak|fight|stop|hit|tell)\b.*\b(merchant|him)\b/, [
      reply("The boy says that the merchant has a knife, and they have a wooden bird.", [beats([perrin("concerned", "He has a knife. We have a wooden bird. Where do we go?")], WHERE_TO)]),
    ]),
    topic("church", "The player brings the boy to the church or the priest.", /\b(church|priest|father martin|martin)\b/, [
      end("church", "They run to the church. The door is open, and the priest was waiting all winter. He puts the two halves together. Now there are words on the bird: Rouen, the blue door.", [
        tell("You run, with a small cold hand in yours. The church door is open. It is never locked."),
        say("martin_01", "sad", "A whole winter I waited for this."),
        tell("He puts the two halves together. Now you can read words on the wing: Rouen. The blue door."),
        perrin("happy", "That's my mother's writing!"),
      ], "the_church"),
    ], { when: [{ flag: "church_safe" }], unless: ONLY_ASKS }),
    topic("church_unknown", "The player wants to go to the church, but does not know the priest.", /\b(church|priest)\b/, [
      reply("The boy does not trust the priest, because the merchant gives him money and the player does not know him.", [beats([
        perrin("concerned", "The merchant gives the priest money. Do you know him? No? Then not there."),
      ], ["Then let's run to...", "We can hide in...", "I'll tell the..."])]),
    ], { when: [{ flag: "church_safe", is: false }] }),
    topic("inn", "The player brings the boy to the inn or to their room.", /\b(inn|jeanne|room|hotel|bed)\b/, [
      end("inn", "They go up the back stairs of the inn to the player's room. At night the merchant asks for a boy, and Jeanne laughs too loudly and says that she never counts her guests.", [
        tell("Your key, the back stairs, a small warm room. Perrin eats all the soup, and then yours."),
        sound("Downstairs, at night: the merchant's voice. He is asking about a boy."),
        say("jeanne_01", "happy", "A boy? Love, I never count my guests!"),
        tell("She laughs too loudly. It works. For one night."),
      ], "the_inn"),
    ], { when: [{ flag: "has_room" }], unless: ONLY_ASKS }),
    topic("inn_unknown", "The player wants to go to the inn, but has no room there.", /\b(inn|jeanne|room|hotel)\b/, [
      reply("They have no room there, and the merchant sleeps at the inn.", [beats([perrin("concerned", "He sleeps at the inn! And we have no room there. Another place?")], ["Then let's run to...", "We can hide in...", "I'll tell the..."])]),
    ], { when: [{ flag: "has_room", is: false }] }),
    topic("where_to", "The player asks where to go or what to do, or wants to go without saying where.",
      new RegExp(`${COME_ON.source}|\\bwhere (can|do|should|will|shall) (we|i|you)\\b|\\bwhat (should|can|do|will) (i|we|you) (do|want)\\b|\\bnot know (what|where)\\b|\\bsafe place\\b`), [
        reply("The boy names three ways: the church, the inn, or the forest. The player has to choose.", [beats([
          perrin("concerned", "The church? The inn? Or do we run into the forest? You have to choose."),
        ], ["Let's go to the...", "Let's run to...", "I know a place..."])]),
        reply("The boy does not wait any more. He takes the player's hand.", [beats([perrin("concerned", "Say it! Church, inn or forest?")], ["Let's go to the...", "Let's run to...", "I know a place..."])]),
      ], { unless: RUN }),
    topic("the_way", "The player asks if the boy knows the way, or if he can walk or run.", /\b(know the way|the way to|can you (run|walk)|how far)\b/, [
      reply("The boy can run, and he counted every turn of the road to Rouen.", [beats([perrin("neutral", "I can run. And I know the way to Rouen. I counted every turn.")], WHERE_TO)]),
    ]),
    topic("run", "The player runs away with the boy into the forest, to Rouen or home.", RUN, [
      end("road", "They run out of the village into the forest. The bell rings behind them and does not stop. The boy knows the way to Rouen.", [
        tell("You run. Past the last house, over the wall, into the trees."),
        sound("Behind you the bell starts to ring, and it doesn't stop."),
        perrin("happy", "You don't know the way, do you? I do. Rouen. My mother is behind a blue door."),
        tell("Half a loaf of bread, two halves of a bird, and a whole village behind you."),
      ], "forest"),
    ], { unless: ONLY_ASKS }),
    topic("comfort", "The player calms the boy, says that they will help, or that they are the one.", /\b(not (be )?(afraid|worry|scared|cry|shout)|calm|safe|(i will|i can|let me|want to) help|help you|i am (your )?(friend|the one|here)|trust me|it is (ok|all right)|be quiet|do not worry|not (\w+ ){0,2}leave (you|him)|never leave|together)\b|^(yes|yeah|ok)\b/, [
      reply("The boy believes the player and asks where they go.", [beats([perrin("happy", "Good. Then quick, before he counts his sacks."), perrin("concerned", "Where do we go?")], WHERE_TO)]),
      reply("The boy is glad, but he needs a plan.", [beats([perrin("concerned", "Yes, but where? You have to say it.")], WHERE_TO)]),
    ]),
    topic("needs", "The player offers food or water, or asks if he is hungry, hurt or cold.", /\b(hungry|water|food|eat|drink|thirsty|hurt|cold|ok|all right)\b/, [
      reply("He got water, but no food since yesterday.", [beats([perrin("neutral", "He gave me water, like a horse. I'm hungry, but I can run.")], WHERE_TO)]),
    ]),
    topic("not_the_one", "The player says that they are not the one, or do not know him.", /^no\b|\bnot (the one|know (you|what|where|him))\b|\bnot sure\b|\bmaybe\b/, [
      reply("The boy says that the bird knows better.", [beats([perrin("neutral", "The bird says yes. Birds are smarter than people."), perrin("concerned", "Where do we go?")], WHERE_TO)]),
    ]),
  ],
  pressed: reply("The boy has said that already. He needs a plan.", [
    beats([perrin("concerned", "I told you. Where do we go?")], WHERE_TO), beats([perrin("concerned", "Quick! He is counting his sacks.")], WHERE_TO),
  ]),
  patience: {
    turns: 4,
    warning: reply("Steps come closer. The boy is afraid and wants a decision now.", [beats([
      sound("Steps outside. Slow, heavy steps."), perrin("concerned", "He is coming! Where do we go? Say it!"),
    ], WHERE_TO)]),
    closing: reply("The player waited too long. The merchant takes the sack himself and leaves. The other half of the bird is in the player's pocket.", [beats([
      merchant("angry", "You talk too much, stranger. I'll carry that one myself."),
      tell("He takes the sack. It doesn't move. It doesn't make a sound."),
      tell("The cart is gone before you can say a word. In your pocket, the bird isn't half any more."),
    ])], { ends: "left", events: [to("village_road")] }),
  },
  reactions: [
    {
      id: "scares_him", when: { intents: ["threaten"] },
      ...reply("The player speaks of violence. The boy steps back. He does not want that.", [
        beats([tell("He steps back, against the wall."), perrin("sad", "No. Please don't hurt anybody.")], WHERE_TO), beats([perrin("sad", "You are not like him. Are you?")], WHERE_TO),
      ]),
    },
    {
      id: "asks", when: { intents: ["ask"] },
      ...reply("The boy does not know. He wants to leave.", [
        beats([perrin("concerned", "I don't know. I was in a sack!")], WHERE_TO), beats([perrin("concerned", "Ask me later. Where do we go?")], WHERE_TO),
      ]),
    },
    {
      id: "listens",
      ...reply("The boy waits for a plan.", [
        beats([perrin("concerned", "Yes. But where do we go?")], WHERE_TO), beats([perrin("concerned", "And now? What do we do?")], WHERE_TO),
      ]),
    },
  ],
  outcomes: {
    church: [flag("saved_him"), flag("bird_whole")], inn: [flag("saved_him")], road: [flag("saved_him")], guards_yes: [flag("saved_him"), flag("merchant_caught")],
    guards_no: [flag("locked_up"), flag("bird_whole")], left: [flag("left_him"), flag("bird_whole")],
    delivered: [flag("left_him"), flag("bird_whole"), { type: "paid", var: "agreed_pay", minus: 1 }],
  },
};
