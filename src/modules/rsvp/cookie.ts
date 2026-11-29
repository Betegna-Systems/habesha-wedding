/** Name of the cookie that holds a guest's RSVP edit token, scoped to one wedding page. */
export const rsvpCookieName = (weddingId: string) => `rsvp_${weddingId.replace(/-/g, "")}`;
