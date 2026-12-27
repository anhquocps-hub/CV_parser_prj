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
import { formatDateRange } from "@/lib/cv/format";
import type { Cv } from "@/lib/cv/schema";
import { isLink } from "@/lib/cv/validation";
import { prepareCv, type CvLanguage } from "./prepare";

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

const TITLES: Record<CvLanguage, Record<string, string>> = {
  vi: {
    summary: "Giới thiệu",
    experience: "Kinh nghiệm làm việc",
    education: "Học vấn",
    skills: "Kỹ năng",
    projects: "Dự án",
    present: "Hiện tại",
    role: "Vai trò",
  },
  en: {
    summary: "Summary",
    experience: "Experience",
    education: "Education",
    skills: "Skills",
    projects: "Projects",
    present: "Present",
    role: "Role",
  },
};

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

function Entry({
  title,
  dates,
  subtitle,
  link,
  bullets,
}: {
  title: string;
  dates: string;
  subtitle: string;
  link?: string;
  bullets: string[];
}) {
  return (
    <View style={styles.entry}>
      <View wrap={false} minPresenceAhead={bullets.length > 0 ? 20 : 0}>
        <View style={styles.row}>
          <Text style={styles.strong}>{title}</Text>
          {dates !== "" && <Text style={styles.dates}>{dates}</Text>}
        </View>
        {subtitle !== "" && <Text>{subtitle}</Text>}
        {link && <WebLink url={link} />}
      </View>
      {bullets.map((text, index) => (
        // A bullet moves to the next page as a whole, unless it is very long.
        <View
          key={index}
          style={styles.bullet}
          wrap={text.length > MAX_UNBROKEN_LENGTH}
        >
          <Text style={styles.bulletMark}>•</Text>
          <Text style={styles.bulletText}>{text}</Text>
        </View>
      ))}
    </View>
  );
}

/** A single-column CV, which is easy to read for people and for software. */
function CvDocument({ cv, language }: { cv: Cv; language: CvLanguage }) {
  const { contact } = cv;
  const titles = TITLES[language];
  const datesOf = (range: Parameters<typeof formatDateRange>[0]) =>
    formatDateRange(range, titles.present);
  const details = [contact.email, contact.phone, contact.location].filter(
    Boolean,
  );

  return (
    <Document
      title={contact.fullName ? `CV - ${contact.fullName}` : "CV"}
      author={contact.fullName}
      language={language}
    >
      <Page size="A4" style={styles.page}>
        {contact.fullName !== "" && (
          <Text style={styles.name}>{contact.fullName}</Text>
        )}
        {details.length > 0 && (
          <Text style={styles.contact}>{details.join("  |  ")}</Text>
        )}
        {contact.links.map((url, index) => (
          <WebLink key={index} url={url} />
        ))}

        {cv.summary !== "" && (
          <Section title={titles.summary}>
            <Text>{cv.summary}</Text>
          </Section>
        )}

        {cv.experience.length > 0 && (
          <Section title={titles.experience}>
            {cv.experience.map((job) => (
              <Entry
                key={job.id}
                title={job.title || job.company}
                dates={datesOf(job)}
                subtitle={[job.title && job.company, job.location]
                  .filter(Boolean)
                  .join(", ")}
                bullets={job.bullets}
              />
            ))}
          </Section>
        )}

        {cv.education.length > 0 && (
          <Section title={titles.education}>
            {cv.education.map((entry) => (
              <Entry
                key={entry.id}
                title={entry.school || entry.degree}
                dates={datesOf(entry)}
                subtitle={entry.school && entry.degree}
                bullets={entry.details}
              />
            ))}
          </Section>
        )}

        {cv.skills.length > 0 && (
          <Section title={titles.skills}>
            {cv.skills.map((group) => (
              <Text key={group.id}>
                {group.category !== "" && (
                  <Text style={styles.strong}>{group.category}: </Text>
                )}
                {group.items.join(", ")}
              </Text>
            ))}
          </Section>
        )}

        {cv.projects.length > 0 && (
          <Section title={titles.projects}>
            {cv.projects.map((project) => (
              <Entry
                key={project.id}
                title={project.name || project.role}
                dates={datesOf(project)}
                subtitle={
                  project.name && project.role
                    ? `${titles.role}: ${project.role}`
                    : ""
                }
                link={project.link}
                bullets={project.bullets}
              />
            ))}
          </Section>
        )}
      </Page>
    </Document>
  );
}

export function renderCvPdf(cv: Cv, language: CvLanguage): Promise<Buffer> {
  return renderToBuffer(
    <CvDocument cv={prepareCv(cv)} language={language} />,
  );
}
