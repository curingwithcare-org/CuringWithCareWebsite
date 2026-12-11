// Google sign-in for the journalism team, with Auth.js. Signing in proves who someone is;
// it does not grant anything. Whether they may upload is decided on every request in
// src/server/access.js from OWNER_EMAILS and the uploader list, so nothing about roles is
// ever stored in the session cookie.

import NextAuth from "next-auth";
import Google from "next-auth/providers/google";
import { normalizeEmail } from "./src/shared/journalism";

export const { handlers, auth, signIn, signOut } = NextAuth({
  providers: [
    Google({
      // Always show the account chooser: officers often have a school and a personal account.
      authorization: { params: { prompt: "select_account", scope: "openid email profile" } },
    }),
  ],
  session: { strategy: "jwt", maxAge: 30 * 24 * 60 * 60 },
  // The site runs behind Vercel, which sets the Host header; previews and production share this code.
  trustHost: true,
  pages: { signIn: "/journalism/manage", error: "/journalism/manage" },
  callbacks: {
    // Only a Google account whose email Google has verified may sign in at all.
    signIn({ account, profile }) {
      return account?.provider === "google" && profile?.email_verified === true && typeof profile.email === "string";
    },
    jwt({ token, profile }) {
      if (profile?.email) token.email = normalizeEmail(profile.email);
      return token;
    },
    session({ session, token }) {
      // Keep the session to the two things the pages show. No roles here on purpose.
      session.user = { email: normalizeEmail(token.email), name: token.name || null };
      return session;
    },
  },
});
