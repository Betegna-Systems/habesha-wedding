import { describe, expect, it } from "vitest";
import { normalizeEthiopianPhone, parseGuestPaste } from "./parse";

describe("parseGuestPaste", () => {
  it("reads names, phones and household sizes in mixed formats", () => {
    const { guests, skipped } = parseGuestPaste(
      ["Name, Phone, People", "Abebe Kebede, 0911 223344, 3", "ሰላም ታደሰ\t+251922334455", "", "Yonas", "Mekdes; 0711223344; 2"].join("\n"),
    );
    expect(skipped).toBe(1);
    expect(guests).toEqual([
      { name: "Abebe Kebede", phone: "+251911223344", householdSize: 3 },
      { name: "ሰላም ታደሰ", phone: "+251922334455", householdSize: 1 },
      { name: "Yonas", phone: "", householdSize: 1 },
      { name: "Mekdes", phone: "+251711223344", householdSize: 2 },
    ]);
  });

  it("caps household size and the number of rows", () => {
    expect(parseGuestPaste("A, 99").guests[0].householdSize).toBe(20);
    const many = Array.from({ length: 5 }, (_, i) => `G${i}`).join("\n");
    expect(parseGuestPaste(many, 3)).toEqual({ guests: expect.any(Array), skipped: 2 });
  });
});

describe("normalizeEthiopianPhone", () => {
  it.each([
    ["0911223344", "+251911223344"],
    ["911223344", "+251911223344"],
    ["251911223344", "+251911223344"],
    ["+251 91 122 3344", "+251911223344"],
    ["+1 202 555 0100", "+12025550100"],
  ])("%s → %s", (input, out) => expect(normalizeEthiopianPhone(input)).toBe(out));
});
