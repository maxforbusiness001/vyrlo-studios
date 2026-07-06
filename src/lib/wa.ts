// WhatsApp helpers
export const VYRLO_WA_NUMBER = "91XXXXXXXXXX";

export function waLink(number: string, message: string): string {
  const digits = number.replace(/\D/g, "");
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

export const VYRLO_WA = {
  general: waLink(
    VYRLO_WA_NUMBER,
    "Hi Vyrlo Studios, I'm interested in a website for my business",
  ),
  realEstateLink: waLink(
    VYRLO_WA_NUMBER,
    "Hi Vyrlo Studios, I want a WhatsApp link for my real estate business",
  ),
  contact: waLink(
    VYRLO_WA_NUMBER,
    "Hi Vyrlo Studios, I'd like to talk about a project",
  ),
};
