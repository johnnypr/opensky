// Bring the window on the shared screen forward when a step needs it, then
// confirm that the keyboard is there. A missing window or a failed raise leaves
// the caller to pause. Takeover still throws.
function overlap(frame, bounds) {
  if (!frame || !bounds) return 0;
  const x = Math.max(frame.x, bounds.x);
  const y = Math.max(frame.y, bounds.y);
  const right = Math.min(frame.x + frame.width, bounds.x + bounds.width);
  const bottom = Math.min(frame.y + frame.height, bounds.y + bounds.height);
  const width = right - x,
    height = bottom - y;
  return width > 0 && height > 0 ? width * height : 0;
}
// Same rule as a window that counts as being on a screen: more than half of it.
function mostlyOn(frame, bounds) {
  const area = frame && frame.width * frame.height;
  return area > 0 && 2 * overlap(frame, bounds) > area;
}
async function claimFocus({
  raise,
  otherScreen,
  check,
  delay,
  signal,
  point,
  bounds,
}) {
  if (typeof raise !== "function" || !point || !bounds) return false;
  await check();
  signal?.throwIfAborted();
  let raised;
  try {
    raised = await raise(point, bounds, signal);
  } catch (error) {
    if (signal?.aborted) throw error;
    if (String(error?.message).includes("You took control")) throw error;
    return false;
  }
  if (!raised) return false;
  for (let i = 0; i < 16; i++) {
    await check();
    signal?.throwIfAborted();
    if ((await otherScreen()) === false) return true;
    await delay(25);
  }
  return false;
}
module.exports = { claimFocus, mostlyOn };
