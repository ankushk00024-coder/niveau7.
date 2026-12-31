/** The learner's own "thank-you" price: `open` = can be used until ends_at; `running` = they pay `price` until ends_at, then `full`. */
export type LoyaltyOffer = { state: "open" | "running"; kind?: "thanks" | "new_year"; price: number; full: number; months: number; ends_at: string };
