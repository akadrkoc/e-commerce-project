/** Phrases taken from the product descriptions, for display as a list. */
const NOTES: Record<string, string[]> = {
  "Ethiopia Yirgacheffe": ["Blueberry", "Lemon", "Dark chocolate"],
  "Colombia Supremo": ["Caramel sweetness", "Nutty undertones", "Clean finish"],
  "House Blend": ["Chocolate", "Toasted almond"],
  "Espresso Roast": ["Dark chocolate", "Brown sugar", "Smoky finish"],
  "Kenya AA": ["Blackcurrant", "Grapefruit", "Syrupy sweetness"],
  "Decaf Swiss Water": ["Chocolate", "Hazelnut"],
};

/**
 * Only returns notes the current description still mentions, so editing a
 * product in the database cannot leave a wrong claim on the page.
 */
export function tastingNotes(product: { name: string; description: string }) {
  const description = product.description.toLowerCase();
  return (NOTES[product.name] ?? []).filter((note) =>
    description.includes(note.toLowerCase())
  );
}
