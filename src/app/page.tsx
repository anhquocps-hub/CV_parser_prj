import { CvApp } from "@/components/cv-app";

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-8 px-4 py-8 xl:max-w-7xl">
      <h1 className="text-lg font-bold text-blue-800">CV Parser and Editor</h1>
      <CvApp />
    </main>
  );
}
