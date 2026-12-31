const QUESTIONS = [
  { a: "No. Everything runs in your browser on mock data until you connect yours.", q: "Is there a backend?" },
  { a: "No. It is a demo sign-in that opens filled in.", q: "Is the sign-in real?" },
  { a: "Next.js 16, React 19, Tailwind CSS 4 and UI SDK.", q: "What is it built with?" },
  { a: "Yes. Delete its folder, its route and one line. Typecheck shows what else used it.", q: "Can I remove a module?" },
];

export function Questions() {
  return (
    <section aria-labelledby="questions-title" className="mx-auto w-full max-w-4xl px-4 pt-28 md:px-6 md:pt-36" id="questions">
      <h2 className="font-semibold text-3xl tracking-tighter md:text-4xl" id="questions-title">
        Questions
      </h2>
      <dl className="mt-8 divide-y border-y">
        {QUESTIONS.map((item) => (
          <div className="grid gap-1 py-5 md:grid-cols-[16rem_1fr] md:gap-6" key={item.q}>
            <dt className="font-medium">{item.q}</dt>
            <dd className="text-pretty text-muted-foreground">{item.a}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
