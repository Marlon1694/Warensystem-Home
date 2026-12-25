/** Die Demo wertet kein Foto aus, sondern liest diesen Beispiel-Bon. */
export const DEMO_RECEIPT = `BIO VOLLMILCH 3,5%      2,58 B
   2 Stk x    1,29
BUTTER                  2,79 B
RINDERHACK 500G         5,99 B
PAPRIKA ROT             1,60 B
   0,402 kg x  3,99 EUR/kg
JOGH. NATUR             1,47 B
   3 Stk x    0,49
VOLLMILCHSCHOKOLADE     1,19 B
PFAND 0,25 EURO         0,25 A
SUMME            EUR   15,87`;

export const readPages = async (files: File[]) => files.map((_, index) => (index === 0 ? DEMO_RECEIPT : ''));
