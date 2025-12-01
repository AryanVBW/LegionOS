const stage = process.env.SST_STAGE || "dev"

export default {
  url: stage === "production" ? "https://ContexEngine.ai" : `https://${stage}.ContexEngine.ai`,
  console: stage === "production" ? "https://ContexEngine.ai/auth" : `https://${stage}.ContexEngine.ai/auth`,
  email: "contact@anoma.ly",
  socialCard: "https://social-cards.sst.dev",
  github: "https://github.com/sst/ContexEngine",
  discord: "https://ContexEngine.ai/discord",
  headerLinks: [
    { name: "Home", url: "/" },
    { name: "Docs", url: "/docs/" },
  ],
}
