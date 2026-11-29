import type { ComponentType } from "react";
import { HabeshaGold } from "./habesha-gold";
import { ModernMinimal } from "./modern-minimal";
import { OrthodoxBlessing } from "./orthodox-blessing";
import { RomanticFloral } from "./romantic-floral";
import type { TemplateProps } from "./shared";
import type { TemplateKey } from "./registry";
import type { WeddingConfig } from "@/modules/template/config";

export const templateComponents: Record<TemplateKey, ComponentType<TemplateProps>> = {
  "habesha-gold": HabeshaGold,
  "modern-minimal": ModernMinimal,
  "orthodox-blessing": OrthodoxBlessing,
  "romantic-floral": RomanticFloral,
};

/** Clearly fictional couple used for demos and template previews. */
export const demoConfig: Record<"en" | "am", WeddingConfig> = {
  en: {
    brideName: "Meron",
    groomName: "Dawit",
    headline: "Together with their families",
    message:
      "With joy in our hearts and the blessing of our families,\nwe invite you to celebrate our wedding with us.",
    date: "2027-01-23",
    time: "14:00",
    calendar: "both",
    ceremonyVenue: "St. Gabriel Church",
    ceremonyAddress: "Bole, Addis Ababa",
    receptionVenue: "Garden Hall",
    receptionAddress: "Old Airport, Addis Ababa",
    receptionTime: "18:00",
    mapUrl: "",
    dressCode: "Habesha kemis or formal",
    schedule: [
      { time: "14:00", label: "Church ceremony" },
      { time: "16:00", label: "Photos in the garden" },
      { time: "18:00", label: "Reception and dinner" },
      { time: "20:30", label: "Cake and dancing" },
    ],
    photoId: "",
    accent: "gold",
    sections: { countdown: true, schedule: true, rsvp: true },
  },
  am: {
    brideName: "ሜሮን",
    groomName: "ዳዊት",
    headline: "ከቤተሰቦቻቸው ጋር በመሆን",
    message: "በልባችን ደስታና በቤተሰቦቻችን ምርቃት፣\nበሰርጋችን ቀን ከእኛ ጋር እንድታከብሩ በአክብሮት እንጋብዛችኋለን።",
    date: "2027-01-23",
    time: "14:00",
    calendar: "both",
    ceremonyVenue: "ቅዱስ ገብርኤል ቤተ ክርስቲያን",
    ceremonyAddress: "ቦሌ፣ አዲስ አበባ",
    receptionVenue: "ጋርደን አዳራሽ",
    receptionAddress: "አሮጌው ኤርፖርት፣ አዲስ አበባ",
    receptionTime: "18:00",
    mapUrl: "",
    dressCode: "የሐበሻ ቀሚስ ወይም መደበኛ ልብስ",
    schedule: [
      { time: "14:00", label: "የቤተ ክርስቲያን ሥነ ሥርዓት" },
      { time: "16:00", label: "በአትክልት ስፍራ ፎቶ" },
      { time: "18:00", label: "ግብዣና እራት" },
      { time: "20:30", label: "ኬክና ጭፈራ" },
    ],
    photoId: "",
    accent: "gold",
    sections: { countdown: true, schedule: true, rsvp: true },
  },
};
