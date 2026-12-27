"use client";

import type { Cv } from "@/lib/cv/schema";
import type { CvErrors } from "@/lib/cv/validation";
import { EntryList } from "./entry-list";
import { DateRangeFields, LinesField, TextArea, TextField } from "./fields";

const NO_DATES = { startDate: "", endDate: "", isCurrent: false };

export type SectionKey = keyof Cv;

export const SECTION_TITLES: Record<SectionKey, string> = {
  contact: "Thông tin liên hệ",
  summary: "Giới thiệu",
  experience: "Kinh nghiệm",
  education: "Học vấn",
  skills: "Kỹ năng",
  projects: "Dự án",
  extra: "Mục khác",
  unclassified: "Chưa phân loại",
};

interface EditorProps<K extends SectionKey> {
  value: Cv[K];
  onChange: (value: Cv[K]) => void;
  errors: CvErrors;
}

function ContactEditor({ value, onChange, errors }: EditorProps<"contact">) {
  return (
    <div className="flex flex-col gap-4 rounded-xl border border-slate-300 bg-white p-4 sm:p-5">
      <TextField
        label="Họ tên"
        value={value.fullName}
        onChange={(fullName) => onChange({ ...value, fullName })}
        error={errors["contact.fullName"]}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField
          label="Email"
          type="email"
          value={value.email}
          onChange={(email) => onChange({ ...value, email })}
          error={errors["contact.email"]}
        />
        <TextField
          label="Điện thoại"
          type="tel"
          value={value.phone}
          onChange={(phone) => onChange({ ...value, phone })}
          error={errors["contact.phone"]}
        />
      </div>
      <TextField
        label="Địa chỉ"
        value={value.location}
        onChange={(location) => onChange({ ...value, location })}
      />
      <LinesField
        label="Liên kết"
        help="Mỗi dòng một liên kết, ví dụ github.com/ten-ban"
        items={value.links}
        onChange={(links) => onChange({ ...value, links })}
        path="contact.links"
        errors={errors}
      />
    </div>
  );
}

function SummaryEditor({ value, onChange }: EditorProps<"summary">) {
  return (
    <div className="rounded-xl border border-slate-300 bg-white p-4 sm:p-5">
      <TextArea
        label="Giới thiệu bản thân"
        help="Nên viết 2–4 câu."
        value={value}
        onChange={onChange}
      />
    </div>
  );
}

function ExperienceEditor({
  value,
  onChange,
  errors,
}: EditorProps<"experience">) {
  return (
    <EntryList
      entries={value}
      onChange={onChange}
      noun="kinh nghiệm"
      titleOf={(job) => job.title || job.company}
      createEntry={(id) => ({
        id,
        title: "",
        company: "",
        location: "",
        ...NO_DATES,
        bullets: [],
      })}
      renderFields={(job, index, update) => (
        <>
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField
              label="Chức danh"
              value={job.title}
              onChange={(title) => update({ title })}
            />
            <TextField
              label="Công ty"
              value={job.company}
              onChange={(company) => update({ company })}
            />
          </div>
          <TextField
            label="Địa điểm"
            value={job.location}
            onChange={(location) => update({ location })}
          />
          <DateRangeFields
            value={job}
            onChange={update}
            path={`experience.${index}`}
            errors={errors}
            currentLabel="Tôi đang làm công việc này"
          />
          <LinesField
            label="Mô tả công việc"
            help="Mỗi dòng là một gạch đầu dòng."
            items={job.bullets}
            onChange={(bullets) => update({ bullets })}
          />
        </>
      )}
    />
  );
}

function EducationEditor({
  value,
  onChange,
  errors,
}: EditorProps<"education">) {
  return (
    <EntryList
      entries={value}
      onChange={onChange}
      noun="học vấn"
      titleOf={(entry) => entry.school || entry.degree}
      createEntry={(id) => ({
        id,
        school: "",
        degree: "",
        ...NO_DATES,
        details: [],
      })}
      renderFields={(entry, index, update) => (
        <>
          <TextField
            label="Trường"
            value={entry.school}
            onChange={(school) => update({ school })}
          />
          <TextField
            label="Bằng cấp, chuyên ngành"
            value={entry.degree}
            onChange={(degree) => update({ degree })}
          />
          <DateRangeFields
            value={entry}
            onChange={update}
            path={`education.${index}`}
            errors={errors}
            currentLabel="Tôi đang học ở đây"
          />
          <LinesField
            label="Chi tiết"
            help="Mỗi dòng một ý, ví dụ điểm trung bình, học bổng."
            items={entry.details}
            onChange={(details) => update({ details })}
          />
        </>
      )}
    />
  );
}

function SkillsEditor({ value, onChange }: EditorProps<"skills">) {
  return (
    <EntryList
      entries={value}
      onChange={onChange}
      noun="nhóm kỹ năng"
      titleOf={(group) => group.category}
      createEntry={(id) => ({ id, category: "", items: [] })}
      renderFields={(group, _, update) => (
        <>
          <TextField
            label="Tên nhóm"
            help="Có thể để trống."
            value={group.category}
            onChange={(category) => update({ category })}
          />
          <LinesField
            label="Các kỹ năng"
            help="Mỗi dòng một kỹ năng."
            items={group.items}
            onChange={(items) => update({ items })}
          />
        </>
      )}
    />
  );
}

function ProjectsEditor({ value, onChange, errors }: EditorProps<"projects">) {
  return (
    <EntryList
      entries={value}
      onChange={onChange}
      noun="dự án"
      titleOf={(project) => project.name}
      createEntry={(id) => ({
        id,
        name: "",
        role: "",
        link: "",
        ...NO_DATES,
        bullets: [],
      })}
      renderFields={(project, index, update) => (
        <>
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField
              label="Tên dự án"
              value={project.name}
              onChange={(name) => update({ name })}
            />
            <TextField
              label="Vai trò"
              value={project.role}
              onChange={(role) => update({ role })}
            />
          </div>
          <TextField
            label="Liên kết"
            value={project.link}
            onChange={(link) => update({ link })}
            error={errors[`projects.${index}.link`]}
          />
          <DateRangeFields
            value={project}
            onChange={update}
            path={`projects.${index}`}
            errors={errors}
            currentLabel="Dự án đang tiếp tục"
          />
          <LinesField
            label="Mô tả dự án"
            help="Mỗi dòng là một gạch đầu dòng."
            items={project.bullets}
            onChange={(bullets) => update({ bullets })}
          />
        </>
      )}
    />
  );
}

function ExtraEditor({ value, onChange }: EditorProps<"extra">) {
  return (
    <EntryList
      entries={value}
      onChange={onChange}
      noun="mục"
      titleOf={(section) => section.title}
      createEntry={(id) => ({ id, title: "", items: [] })}
      renderFields={(section, _, update) => (
        <>
          <TextField
            label="Tên mục"
            help="Ví dụ: Chứng chỉ, Giải thưởng, Hoạt động."
            value={section.title}
            onChange={(title) => update({ title })}
          />
          <LinesField
            label="Nội dung"
            help="Mỗi dòng là một gạch đầu dòng."
            items={section.items}
            onChange={(items) => update({ items })}
          />
        </>
      )}
    />
  );
}

function UnclassifiedEditor({ value, onChange }: EditorProps<"unclassified">) {
  return (
    <div className="rounded-xl border border-slate-300 bg-white p-4 sm:p-5">
      <LinesField
        label="Nội dung chưa phân loại"
        help="Phần này không được đưa vào CV mới. Hãy cắt nội dung cần giữ và dán sang mục phù hợp."
        items={value}
        onChange={onChange}
      />
    </div>
  );
}

export function SectionEditor({
  section,
  cv,
  onChange,
  errors,
}: {
  section: SectionKey;
  cv: Cv;
  onChange: (cv: Cv) => void;
  errors: CvErrors;
}) {
  function props<K extends SectionKey>(key: K): EditorProps<K> {
    return {
      value: cv[key],
      onChange: (value) => onChange({ ...cv, [key]: value }),
      errors,
    };
  }

  switch (section) {
    case "contact":
      return <ContactEditor {...props("contact")} />;
    case "summary":
      return <SummaryEditor {...props("summary")} />;
    case "experience":
      return <ExperienceEditor {...props("experience")} />;
    case "education":
      return <EducationEditor {...props("education")} />;
    case "skills":
      return <SkillsEditor {...props("skills")} />;
    case "projects":
      return <ProjectsEditor {...props("projects")} />;
    case "extra":
      return <ExtraEditor {...props("extra")} />;
    case "unclassified":
      return <UnclassifiedEditor {...props("unclassified")} />;
  }
}
