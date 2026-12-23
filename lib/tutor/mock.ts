import type { TutorTransport } from "./types";

const REPLY_TEXT = `Good question. Let's do it together.

**Step 1.** The denominators are 3 and 4, so find a common one. $3 \\times 4 = 12$.

**Step 2.** Rewrite both fractions with 12 at the bottom:

$$\\frac{2}{3} = \\frac{8}{12} \\qquad \\frac{1}{4} = \\frac{3}{12}$$

**Step 3.** Now add the tops: $8 + 3 = 11$.

So the answer is $\\frac{11}{12}$.

Try this one on your own: what is $\\frac{1}{2} + \\frac{2}{5}$?`;

const REPLY_PHOTO = `I can see the question in your photo. It asks for the area of the shaded part.

Before I show the working, what shape is left when you take the small square away from the big one?

Here is a hint: the big square has sides of $10$ cm, so its area is $10 \\times 10 = 100 \\text{ cm}^2$.`;

/** Streams a canned reply in small chunks at a realistic pace. Design checkpoint only. */
export const mockTransport: TutorTransport = async ({ messages, signal, onDelta }) => {
  const last = messages[messages.length - 1];
  const reply = last?.image ? REPLY_PHOTO : REPLY_TEXT;
  await wait(450, signal);
  let i = 0;
  while (i < reply.length) {
    const step = 2 + Math.floor(Math.random() * 6);
    onDelta(reply.slice(i, i + step));
    i += step;
    await wait(18 + Math.random() * 22, signal);
  }
};

function wait(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) return reject(new DOMException("Aborted", "AbortError"));
    const t = setTimeout(resolve, ms);
    signal.addEventListener(
      "abort",
      () => {
        clearTimeout(t);
        reject(new DOMException("Aborted", "AbortError"));
      },
      { once: true },
    );
  });
}
