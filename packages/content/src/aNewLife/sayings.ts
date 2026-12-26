import type { Saying, World } from "@rpg/engine";

/** The sentence is offered only to an answer that means the same, which `like` checks. */
const s = (english: string, like: RegExp): Saying => ({ english, like });

const UNDERSTAND = s("Sorry, I didn't catch that.", /\bnot (\w+ )?understand\b|\b(say|repeat) (it|that)?\b.*\bagain\b|\brepeat\b/);
const MAY_ASK = s("Can I ask you something?", /\b(question|ask)\b/);
const BIRD = s("I found this in my pocket. Do you know what it is?", /\b(this|bird)\b.*\?|\bmy pocket\b|\bi (have|found) .*\bbird\b/);
const WHERE = s("What's this place called?", /\b(this|the) (place|village|town)\b.*\?|\bwhere (am i|are we)\b/);
const WHO = s("And who are you, if I may ask?", /\bwho are you\b|\bwhat is your name\b/);
const THANKS = s("Thanks, I appreciate it.", /^(ok |oh )?(thanks|thank you)( \w+){0,3}\W*$/);
const PLACE = {
  dont_understand: UNDERSTAND, may_ask: MAY_ASK, bird: BIRD, where: WHERE, who: WHO, thanks: THANKS,
  silence: s("Why did everybody go quiet?", /\bwhy\b.*\b(quiet|silent|silence|stop|stopped)\b/),
  merchant: s("What do you know about that merchant?", /\b(who is|tell me about|know|about)\b.*\b(merchant|man|him|he)\b/),
  bye: s("I'd better go. Thanks for your time.", /\b(i (must|have to|need to|should|will|am going to) (go|leave)|good ?bye|bye|i (am )?(go|going))\b/),
  hello: s("Good morning. Nice to meet you.", /^(hello|hi|hey|good (morning|day)|nice to meet)\b/),
};

/** Short, natural sentences for what the player just tried to say. By topic id, or by "@" and the intent. */
export const SAYINGS: World["sayings"] = {
  "ch1.the_stranger": {
    dont_understand: UNDERSTAND, bird: BIRD, where: WHERE, who: WHO, may_ask: MAY_ASK, thanks: THANKS,
    no_memory: s("I can't remember a thing.", /\b(not|no|lost my) (\w+ )?(remember|memory)\b/),
    dream: s("This can't be real.", /\b(not real|dream|dreaming)\b/),
    trust: s("How do I know I can trust you?", /\b(trust you|are you (honest|safe|a thief))\b/),
    bad_english: s("My English isn't very good yet.", /\benglish\b.*\b(not|bad|little)\b|\b(not|bad|little)\b.*\benglish\b/),
    why_english: s("What's wrong with speaking English?", /\bwhy\b.*\b(english|dangerous)\b/),
    home: s("I just want to get home.", /\b(go|get|back|way) (back )?(to my )?(home|house)\b/),
    too_weak: s("I'm not strong enough for that.", /^(sorry |no )*(but )?i am (not strong|(too |very )?weak)\W*$/),
    food: s("I haven't eaten all day.", /\b(hungry|need food|want food|not eat)\b/),
    pay: s("How much does it pay?", /\bhow much\b/),
    work: s("What would I have to do?", /\b(what|which) (kind of |sort of )?(work|job)\b|\bwhat (should|do|must|will) i (have to )?do\b|\bwhat is the (work|job)\b/),
    why_me: s("Why me?", /\bwhy do you (want|need) me\b/),
    thinking: s("Let me think about it.", /\b(think|not sure)\b/),
    introduces: s("Nice to meet you.", /^(hello|hi|hey)?\W*(my name is \w+|i am from \w+)\W*$/),
    "@accept": s("All right, I'm in.", /^(yes|ok|sure|good|fine)\b.*\b(come|work|help|go|do it|want|need|take|carry)\b|^(yes|ok|sure)\W*$/),
    "@refuse": s("Thanks, but I'd rather not.", /^no\b/), "@leave": s("Thanks, but I'd rather not.", /\bnot want\b|^no thank/),
  },
  "ch1.the_well": {
    ...PLACE,
    helps: s("Here, let me carry those for you.", /\b(help|carry|take)\b.*\b(you|bucket|buckets|them|it|water)\b/),
    water: s("Could I have some water, please?", /\b(can|could|may) i\b.*\bwater\b|\b(want|need|give me)\b.*\bwater\b/),
    work: s("I'm going to work for him today.", /\bi (\w+ ){0,3}work\w* (for|with) (him|the merchant)\b/),
    why_tell: s("How come you're telling me this?", /\bwhy (are|do|did) you tell/),
    who_cries: s("What exactly did he do?", /\bwhat (did|does|has) he (do|did|done)\b/),
  },
  "ch1.the_church": {
    ...PLACE,
    letter: s("Could you have a look at this letter?", /\b(look|read|see|show)\b/),
    safe: s("Is there somewhere safe I can stay?", /\b(stay|sleep|hide|safe)\b/),
    pray: s("I'd like to light a candle.", /\b(pray|candle)\b/),
    no_memory: s("I can't remember who I am.", /\bnot (\w+ )?(remember|know)\b.*\b(who|name)\b/),
  },
  "ch1.the_inn": {
    ...PLACE,
    soup: s("I'll have the soup, please.", /\bsoup\b/), room: s("I'd like a room for the night.", /\b(room|bed)\b/),
    rolf: s("Who is this Rolf?", /\bwho is\b/), price: s("How much is it?", /\bhow much\b|\bwhat\b.*\bprice\b/),
    work: s("Are you looking for help here?", /\b(do you have|need|want|looking for)\b.*\b(work|job)\b/),
    no_thanks: s("Nothing for me, thanks.", /^no\b|\bnot want\b|\bnothing\b/),
  },
  "ch1.the_deal": {
    dont_understand: UNDERSTAND, bird: BIRD, who: WHO, may_ask: MAY_ASK,
    rumour: s("I know what people here say about you.", /\b(people|village|everybody|they)\b.*\b(say|said|talk|afraid)\b/),
    silence: s("I can keep a secret, for the right price.", /\bnot (tell|say)\b|\bsecret\b|\bsay nothing\b/),
    no_trust: s("I'm not sure I trust you.", /\bnot trust\b/), lying: s("I don't think that's true.", /\bnot (true|believe)\b/),
    guards: s("Maybe the guards would like to hear about this.", /\b(tell|talk|speak|say)\b.*\b(guards?|police)\b/),
    someone: s("There's somebody in there, isn't there?", /\b(somebody|someone|person|child|man)\b.*\bin\b/),
    moved: s("That sack just moved.", /\bsack\b.*\bmov/), look_inside: s("Can I have a look inside?", /\b(look|see|open)\b/),
    contents: s("What's in the sacks?", /\bwhat\b.*\b(carry|carrying|this|these|it|inside|sacks?)\b/), meal: s("What's for dinner?", /\bwhat\b.*\b(food|meal|eat)\b/),
    weight: s("How heavy are they?", /\bhow (much )?(heavy|big)\b|\bare (they|the sacks) (\w+ )?heavy\b/), start: s("When do I start?", /\bwhen\b/),
    distance: s("How far is it?", /\bhow (far|long)\b|\bis (it|the warehouse) (\w+ )?far\b/), when_paid: s("When do I get paid?", /\bwhen\b/),
    price: s("How much are you offering?", /\bhow much\b|\bwhat\b.*\bprice\b/), only_that: s("Is that all?", /\b(only|just)\b/),
    legal: s("This is legal, isn't it?", /\blegal\b/), thinking: s("Give me a moment to think.", /\bthink|wait\b/),
    "@accept": s("It's a deal.", /\b(ok|yes|deal|good|fine|agree|accept|all right|sure)\b/),
    "@refuse": s("I can't do it for that little.", /\b(not enough|too (little|low|cheap)|(very )?(low|little)|cheap)\b/),
    "@offer": s("Could you go a little higher?", /\b(more (money|coins?)|want more|give (me )?more|pay (me )?more|(want|give me|need) (\d+|four|five|six))\b/),
    "@leave": s("Then I'm not interested.", /\bnot want\b|\bno (thank|deal)/),
    "@answer": s("It's hard work, so I'd need a bit more.", /\b(hard|heavy|difficult)\b/),
  },
  "ch1.is_something_wrong": {
    cant_read: s("I can't read, so it doesn't matter.", /\bnot read\b/), silence_costs: s("My silence isn't free.", /\b(silence|quiet|secret)\b/),
    wants_out: s("I don't want to do this any more.", /\bnot want\b/), open_it: s("Let me see what's inside.", /\b(open|see|look|show)\b/),
    accuses: s("Something isn't right here.", /\bsomething\b.*\b(wrong|strange)\b|^yes\W*$/), heard: s("I heard a voice.", /\bhear|heard\b/),
    confront: s("Why does a sack need water?", /\bwhy\b.*\bwater\b/), calm: s("Everything's fine. I'm just tired.", /\b(fine|ok|good|nothing|no problem|tired)\b/),
  },
  "ch1.he_comes_back": {
    haggles: s("It's worth more than that.", /\b(more|not enough|too (little|low))\b/), no_sale: s("Then I'll hold on to it.", /\b(keep|no|not)\b/),
    why_give: s("What's so important about it?", /\bimportant\b|\bwhy do you\b/), wind: s("The wind must have taken it.", /\bwind\b/),
    refuses: s("I'd rather keep it.", /\bkeep\b|\bnot give\b/), trade: s("What's it worth to you?", /\bhow much\b|\bwhat will you\b/),
    cant_read: s("I can't read, so don't worry.", /\bnot read\b/), confront: s("I know what's in that sack.", /\bknow\b.*\bsacks?\b/),
    gives: s("Here you go. You dropped it.", /\bhere\b|\btake it\b/), denies: s("I haven't seen any paper.", /\bnot (see|saw|seen|have)\b|^no\W*$/),
    saw_it: s("I might have seen something.", /\b(maybe|perhaps)\b/),
  },
  "ch1.the_last_sack": {
    dont_understand: UNDERSTAND, who: s("What's your name?", /\bname\b/), why: s("How did you end up in there?", /\bwhy are you\b|\bwho put\b|\bhow did you\b/),
    bird: s("How come you have the other half?", /\b(why|where|how)\b.*\b(bird|half)\b/), mother: s("Where's your family?", /\bwhere\b/),
    back_door: s("I know another way out.", /\b(i know|there is)\b/), soup: s("Rolf, there's fresh soup at the inn!", /\bsoup\b/),
    distract: s("Rolf, the merchant is looking for you.", /\bmerchant\b/), guards: s("I'm going to tell the guards.", /\btell\b/),
    guards_no_proof: s("I'm going to tell the guards.", /\btell\b/), deliver: s("I'm sorry. I can't get involved.", /\bnot help\b/),
    leave_him: s("I'm sorry. I can't get involved.", /\bnot help\b/), blocked: s("We need to get out of here.", /\b(leave|go|out|run|escape)\b/),
    church: s("I know a safe place. Follow me.", /\bchurch\b/), inn: s("You can stay in my room tonight.", /\broom\b/),
    run: s("Come on, let's get out of here.", /\b(run|escape|go)\b/), comfort: s("Don't worry. You're safe with me.", /\b(not (be )?(afraid|worry|scared)|safe|i (will )?help|calm)\b/),
    needs: s("Are you hungry?", /\b(do you (want|need)|food|hungry)\b/), not_the_one: s("I think you've got the wrong person.", /\bnot (the one|know you)\b/),
  },
};
