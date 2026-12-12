import { Counter } from '../models/counter.model.js';

export async function nextSequence(key, prefix, session) {
  const counter = await Counter.findByIdAndUpdate(
    key,
    { $inc: { sequence: 1 } },
    { new: true, upsert: true, setDefaultsOnInsert: true, session },
  );
  return `${prefix}-${String(counter.sequence).padStart(5, '0')}`;
}
