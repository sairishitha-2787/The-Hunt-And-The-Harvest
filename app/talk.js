// Conversation starters for tasks the two partners see differently.
// Each prompt asks the couple to describe what a normal week looks like.
// None asks who is right. Tested in talk.test.js.

export const INTRO =
  "You remember these differently. That's common: each person sees the parts they do. " +
  "Describing a normal week together usually helps more than settling the answer.";

export const PROMPTS = {
  laundry:
    "Walk through laundry in a normal week: when does it get washed, dried and put away, " +
    "and what does each of you do?",
  plan_activities:
    "Think of the last few get-togethers or days out. How did each one go from an idea " +
    "to something on the calendar?",
  care_sick:
    "The last time someone at home was ill, what did a normal day of looking after them involve?",
  groceries:
    "In a normal week, how does food get from “we need this” to the cupboard: " +
    "the list, the shop, putting it away?",
  cleaning:
    "What cleaning happens in a normal week, and which parts happen without anyone mentioning them?",
  meals:
    "Think of last week's meals. How was each one decided, cooked and cleared up?",
  birthdays_gifts:
    "Think of the last few birthdays you marked. How did each one get remembered and the present sorted?",
  noticing_supplies:
    "When something like milk or toilet paper runs low, what normally happens between " +
    "it running low and it being replaced?",
  booking_appointments:
    "Think of the last few appointments in your household. How did each one get booked?",
  tracking_schedules:
    "In a normal week, where does your household's schedule live: a calendar, a chat, someone's head?",
};

export const CLOSING =
  "Looking at the whole list: what would each of you like to be different in a normal week, " +
  "and what would you keep as it is?";

/** Tasks to talk about: those marked "disagree". rows: [{ id, verdict }]. */
export function starters(rows) {
  return rows
    .filter((r) => r.verdict === "disagree")
    .map((r) => {
      if (!(r.id in PROMPTS)) throw new Error(`No prompt for task ${r.id}`);
      return { id: r.id, prompt: PROMPTS[r.id] };
    });
}
