import type { World } from "@rpg/engine";

const UNDERSTAND = "Sorry, I didn't catch that.";
const MAY_ASK = "Can I ask you something?";
const BIRD = "I found this in my pocket. Do you know what it is?";
const SILENCE = "Why did everybody go quiet?";
const HIM = "What do you know about that merchant?";
const WHERE = "What's this place called?";
const WHO = "And who are you, if I may ask?";
const PLACE = {
  dont_understand: UNDERSTAND, silence: SILENCE, bird: BIRD, merchant: HIM, where: WHERE, who: WHO, bye: "I'd better go. Thanks for your time.",
  hello: "Good morning. Nice to meet you.",
};

/** Short, natural sentences for what the player just tried to say. By topic id, or by "@" and the intent. */
export const SAYINGS: World["sayings"] = {
  "ch1.the_stranger": {
    dont_understand: UNDERSTAND, bird: BIRD, no_memory: "I can't remember a thing.", dream: "This can't be real.",
    trust: "How do I know I can trust you?", bad_english: "My English isn't very good yet.", why_english: "What's wrong with speaking English?",
    home: "I just want to get home.", where: WHERE, who: WHO, too_weak: "I'm not strong enough for that.", food: "I haven't eaten all day.",
    pay: "How much does it pay?", work: "What would I have to do?", why_me: "Why me?", thinking: "Let me think about it.",
    thanks: "Thanks, I appreciate it.", may_ask: MAY_ASK, introduces: "Nice to meet you.",
    "@accept": "All right, I'm in.", "@refuse": "Thanks, but I'd rather not.",
  },
  "ch1.the_well": {
    ...PLACE, helps: "Here, let me carry those for you.", water: "Could I have some water, please?", work: "I'm going to work for him today.",
  },
  "ch1.the_church": {
    ...PLACE, letter: "Could you have a look at this letter?", safe: "Is there somewhere safe I can stay?", pray: "I'd like to light a candle.",
    no_memory: "I can't remember who I am.",
  },
  "ch1.the_inn": {
    ...PLACE, soup: "I'll have the soup, please.", room: "I'd like a room for the night.", rolf: "Who is this Rolf?", price: "How much is it?",
    work: "Are you looking for help here?", no_thanks: "Nothing for me, thanks.",
  },
  "ch1.the_deal": {
    dont_understand: UNDERSTAND, bird: BIRD, rumour: "I know what people here say about you.", weakness: "You look worried. Is that worth something?",
    silence: "I can keep a secret, for the right price.", no_trust: "I'm not sure I trust you.", lying: "I don't think that's true.",
    guards: "Maybe the guards would like to hear about this.", someone: "There's somebody in there, isn't there?", moved: "That sack just moved.",
    look_inside: "Can I have a look inside?", contents: "What's in the sacks?", meal: "What's for dinner?", weight: "How heavy are they?",
    start: "When do I start?", distance: "How far is it?", when_paid: "When do I get paid?", price: "How much are you offering?",
    only_that: "Is that all?", legal: "This is legal, isn't it?", who: WHO, thinking: "Give me a moment to think.", may_ask: MAY_ASK,
    "@accept": "It's a deal.", "@refuse": "I can't do it for that little.", "@offer": "Could you go a little higher?", "@leave": "Then I'm not interested.",
    "@answer": "It's hard work, so I'd need a bit more.",
  },
  "ch1.is_something_wrong": {
    cant_read: "I can't read, so it doesn't matter.", silence_costs: "My silence isn't free.", wants_out: "I don't want to do this any more.",
    open_it: "Let me see what's inside.", accuses: "Something isn't right here.", heard: "I heard a voice.",
    confront: "Why does a sack need water?", calm: "Everything's fine. I'm just tired.",
  },
  "ch1.he_comes_back": {
    haggles: "It's worth more than that.", no_sale: "Then I'll hold on to it.", why_give: "What's so important about it?",
    can_read: "I can read just fine.", wind: "The wind must have taken it.", refuses: "I'd rather keep it.", trade: "What's it worth to you?",
    cant_read: "I can't read, so don't worry.", confront: "I know what's in that sack.", gives: "Here you go. You dropped it.",
    denies: "I haven't seen any paper.", saw_it: "I might have seen something.",
  },
  "ch1.the_last_sack": {
    dont_understand: UNDERSTAND, who: "What's your name?", why: "How did you end up in there?", bird: "How come you have the other half?",
    mother: "Where's your family?", back_door: "I know another way out.", soup: "Rolf, there's fresh soup at the inn!", distract: "Rolf, the merchant is looking for you.",
    guards: "I'm going to tell the guards.", guards_no_proof: "I'm going to tell the guards.", deliver: "I'm sorry. I can't get involved.",
    leave_him: "I'm sorry. I can't get involved.", blocked: "We need to get out of here.", church: "I know a safe place. Follow me.",
    inn: "You can stay in my room tonight.", run: "Come on, let's get out of here.", comfort: "Don't worry. You're safe with me.",
    needs: "Are you hungry?", not_the_one: "I think you've got the wrong person.",
  },
};
