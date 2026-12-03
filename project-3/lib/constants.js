export const TRACKS = [
  { value: "pe", label: "PE" },
  { value: "consulting", label: "Consulting" },
  { value: "ib", label: "IB" },
  { value: "data_science", label: "Data Science" },
  { value: "other", label: "Other" },
];

export const TRACK_LABEL = Object.fromEntries(TRACKS.map((t) => [t.value, t.label]));

export const WARMTH = [
  { value: 1, label: "Cold" },
  { value: 2, label: "Warm" },
  { value: 3, label: "Strong" },
];

export const INTERACTION_TYPES = [
  { value: "coffee_chat", label: "Coffee chat" },
  { value: "call", label: "Call" },
  { value: "email", label: "Email" },
  { value: "linkedin", label: "LinkedIn" },
  { value: "event", label: "Event" },
];

export const INTERACTION_LABEL = Object.fromEntries(INTERACTION_TYPES.map((t) => [t.value, t.label]));

export const STAGE_META = [
  { value: "wishlist", label: "Wishlist" },
  { value: "applied", label: "Applied" },
  { value: "interview", label: "Interview" },
  { value: "offer", label: "Offer" },
  { value: "rejected", label: "Rejected" },
];

export const STAGE_LABEL = Object.fromEntries(STAGE_META.map((s) => [s.value, s.label]));

export const SEASONS = ["Summer 2027", "Summer 2028", "Fall 2027", "Full-time 2029"];
