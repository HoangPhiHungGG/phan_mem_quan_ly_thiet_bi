import { Injectable } from "@nestjs/common";
import { InjectModel } from "@nestjs/mongoose";
import type { Model } from "mongoose";
import { DisplayCodeCounter } from "./display-code.schemas";

export function displayCodePrefix(name: string): string {
  const normalized = name
    .trim()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[Đđ]/g, "D")
    .toUpperCase();
  // A letter is eligible at the start or after a non-alphanumeric separator.
  // This skips the embedded letters in values such as "500GB".
  return normalized.match(/(?:^|[^A-Z0-9])([A-Z])/)?.[1] ?? "X";
}

export function formatDisplayCode(
  prefix: string,
  sequence: number,
  width = 4,
): string {
  return `${prefix}${String(sequence).padStart(width, "0")}`;
}

@Injectable()
export class DisplayCodeService {
  constructor(
    @InjectModel(DisplayCodeCounter.name)
    private readonly counters: Model<DisplayCodeCounter>,
  ) {}

  async nextCode(
    entity: string,
    name: string,
    isTaken: (code: string) => Promise<boolean>,
    fixedPrefix?: string,
    minimumSequence = 0,
    width = 4,
  ): Promise<string> {
    const prefix = fixedPrefix ?? displayCodePrefix(name);
    const key = `${entity.trim().toUpperCase()}:${prefix}`;
    // Keep counters ahead of existing records, including after a counter was
    // lost or restored from a backup that predates the current records.
    try {
      await this.counters.updateOne(
        { _id: key },
        { $max: { seq: minimumSequence } },
        { upsert: true },
      );
    } catch (error) {
      if (!this.isDuplicateKey(error)) throw error;
      await this.counters.updateOne(
        { _id: key },
        { $max: { seq: minimumSequence } },
      );
    }
    // Existing manually assigned short codes may already occupy early values.
    // Counter increments remain atomic; occupied values are simply skipped.
    for (let attempt = 0; attempt < 100_000; attempt += 1) {
      const counter = await this.counters.findOneAndUpdate(
        { _id: key },
        { $inc: { seq: 1 } },
        { new: true },
      );
      if (!counter) throw new Error(`DISPLAY_CODE_COUNTER_MISSING:${key}`);
      const code = formatDisplayCode(prefix, counter.seq, width);
      if (!(await isTaken(code))) return code;
    }
    throw new Error(`DISPLAY_CODE_SEQUENCE_EXHAUSTED:${key}`);
  }

  private isDuplicateKey(error: unknown): boolean {
    return (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      (error as { code?: unknown }).code === 11000
    );
  }
}
