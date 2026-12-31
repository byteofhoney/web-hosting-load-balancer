function Footer() {
  return (
    <footer className="border-t border-slate-700">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-5 text-sm text-slate-400">
        <p>Web hosting with a load balancer.</p>
        <a
          href="https://github.com/byteofhoney/web-hosting-load-balancer"
          target="_blank"
          rel="noreferrer"
          className="text-slate-300 hover:text-white"
        >
          Source on GitHub
        </a>
      </div>
    </footer>
  )
}

export default Footer