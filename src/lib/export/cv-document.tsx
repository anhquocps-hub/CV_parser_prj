import path from "node:path";
import {
  Document,
  Font,
  Link,
  Page,
  renderToBuffer,
  StyleSheet,
  Text,
  View,
} from "@react-pdf/renderer";
import type { ReactNode } from "react";
import type { Cv } from "@/lib/cv/schema";
import { isLink } from "@/lib/cv/validation";
import { buildLayout, type CvLayout, type LayoutEntry } from "./layout";
import type { CvLanguage } from "./prepare";

const FONT = "Be Vietnam Pro";
const FONT_FOLDER = path.join(process.cwd(), "assets", "fonts");

// The standard PDF fonts have no Vietnamese letters, so ours is embedded.
Font.register({
  family: FONT,
  fonts: [
    { src: path.join(FONT_FOLDER, "BeVietnamPro-Regular.ttf"), fontWeight: 400 },
    { src: path.join(FONT_FOLDER, "BeVietnamPro-Bold.ttf"), fontWeight: 700 },
  ],
});
const LONG_WORD = 40;
// By default words are split with a hyphen, which would change names and links.
// Only a word too long for a line, such as a link, may break, without a hyphen.
Font.registerHyphenationCallback((word) =>
  word.length > LONG_WORD
    ? Array.from(word, (string) => ({ string, hyphen: null }))
    : [word],
);

const styles = StyleSheet.create({
  page: {
    fontFamily: FONT,
    fontSize: 10,
    lineHeight: 1.45,
    color: "#1e293b",
    paddingVertical: 42,
    paddingHorizontal: 46,
  },
  name: { fontSize: 22, fontWeight: 700, lineHeight: 1.25, color: "#0f172a" },
  contact: { marginTop: 4 },
  link: { color: "#1d4ed8", textDecoration: "none" },
  section: { marginTop: 14 },
  title: {
    fontSize: 13,
    fontWeight: 700,
    color: "#1e40af",
    borderBottomWidth: 1,
    borderBottomColor: "#94a3b8",
    paddingBottom: 2,
    marginBottom: 6,
  },
  entry: { marginBottom: 8 },
  row: { flexDirection: "row", justifyContent: "space-between", gap: 16 },
  strong: { fontWeight: 700, flexShrink: 1 },
  dates: { flexShrink: 0, color: "#475569" },
  bullet: { flexDirection: "row", marginTop: 2 },
  bulletMark: { width: 12 },
  bulletText: { flex: 1 },
});

/** About ten lines. Longer text may continue on the next page. */
const MAX_UNBROKEN_LENGTH = 1000;

function WebLink({ url }: { url: string }) {
  if (!isLink(url)) return <Text>{url}</Text>;
  const target = /^https?:\/\//i.test(url) ? url : `https://${url}`;
  return (
    <Link src={target} style={styles.link}>
      {url}
    </Link>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={styles.section}>
      {/* Moves to the next page when only the title would fit. */}
      <Text style={styles.title} minPresenceAhead={50}>
        {title}
      </Text>
      {children}
    </View>
  );
}

function Bullets({ texts }: { texts: string[] }) {
  return texts.map((text, index) => (
    // A bullet moves to the next page as a whole, unless it is very long.
    <View
      key={index}
      style={styles.bullet}
      wrap={text.length > MAX_UNBROKEN_LENGTH}
    >
      <Text style={styles.bulletMark}>•</Text>
      <Text style={styles.bulletText}>{text}</Text>
    </View>
  ));
}

function Entry({ title, dates, subtitle, link, bullets }: LayoutEntry) {
  return (
    <View style={styles.entry}>
      <View wrap={false} minPresenceAhead={bullets.length > 0 ? 20 : 0}>
        <View style={styles.row}>
          <Text style={styles.strong}>{title}</Text>
          {dates !== "" && <Text style={styles.dates}>{dates}</Text>}
        </View>
        {subtitle !== "" && <Text>{subtitle}</Text>}
        {link !== "" && <WebLink url={link} />}
      </View>
      <Bullets texts={bullets} />
    </View>
  );
}

/** A single-column CV, which is easy to read for people and for software. */
function CvDocument({
  layout,
  language,
}: {
  layout: CvLayout;
  language: CvLanguage;
}) {
  const { name, details, links, sections } = layout;
  return (
    <Document
      title={name ? `CV - ${name}` : "CV"}
      author={name}
      language={language}
    >
      <Page size="A4" style={styles.page}>
        {name !== "" && <Text style={styles.name}>{name}</Text>}
        {details !== "" && <Text style={styles.contact}>{details}</Text>}
        {links.map((url, index) => (
          <WebLink key={index} url={url} />
        ))}

        {sections.map(({ key, title, text, entries, groups, items }) => (
          <Section key={key} title={title}>
            {text !== "" && <Text>{text}</Text>}
            {entries.map((entry) => (
              <Entry key={entry.id} {...entry} />
            ))}
            {groups.map((group) => (
              <Text key={group.id}>
                {group.category !== "" && (
                  <Text style={styles.strong}>{group.category}: </Text>
                )}
                {group.items.join(", ")}
              </Text>
            ))}
            <Bullets texts={items} />
          </Section>
        ))}
      </Page>
    </Document>
  );
}

export function renderCvPdf(cv: Cv, language: CvLanguage): Promise<Buffer> {
  return renderToBuffer(
    <CvDocument layout={buildLayout(cv, language)} language={language} />,
  );
}
