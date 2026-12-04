import type { BrowserContext, Route } from "@playwright/test";

/**
 * Servidor Supabase de mentira para os testes: responde às mesmas rotas que o app usa
 * (login, cadastro, sessão, troca de senha e a tabela olimpo_data).
 * Um mesmo FakeSupabase pode ser ligado a vários contextos = vários "computadores".
 */
export const SUPABASE = "https://dswjfjziqaufnvxcikac.supabase.co";

type FakeUser = { id: string; email: string; password: string; name?: string; confirmed: boolean };

export class FakeSupabase {
  users: FakeUser[] = [];
  data = new Map<string, Map<string, unknown>>(); // userId -> key -> value
  stamps = new Map<string, string>(); // userId:key -> updated_at
  tokens = new Map<string, string>(); // token -> userId
  /** cadastro exige confirmar o e-mail? */
  confirmEmail = false;
  offline = false;
  upserts = 0;

  addUser(email: string, password: string, name?: string) {
    const u = { id: crypto.randomUUID(), email, password, name, confirmed: true };
    this.users.push(u);
    return u;
  }

  private userJson(u: FakeUser) {
    return {
      id: u.id, aud: "authenticated", role: "authenticated", email: u.email,
      email_confirmed_at: u.confirmed ? new Date().toISOString() : null,
      user_metadata: { name: u.name }, app_metadata: { provider: "email" },
      identities: [{ id: u.id, provider: "email" }], created_at: new Date().toISOString(),
    };
  }
  private session(u: FakeUser) {
    const token = `tok-${crypto.randomUUID()}`;
    this.tokens.set(token, u.id);
    return { access_token: token, token_type: "bearer", expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, refresh_token: `ref-${token}`, user: this.userJson(u) };
  }

  async install(context: BrowserContext) {
    await context.route(`${SUPABASE}/**`, (route) => this.handle(route));
  }

  private async handle(route: Route) {
    const req = route.request();
    const cors = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*", "access-control-expose-headers": "*" };
    if (this.offline) return route.abort("internetdisconnected");
    if (req.method() === "OPTIONS") return route.fulfill({ status: 204, headers: cors });
    const url = new URL(req.url());
    const body = req.postData() ? JSON.parse(req.postData()!) : null;
    const json = (status: number, data: unknown) => route.fulfill({ status, headers: { ...cors, "content-type": "application/json" }, body: data === undefined ? "" : JSON.stringify(data) });
    const auth = (req.headers()["authorization"] ?? "").replace(/^Bearer /, "");
    const me = this.users.find((u) => u.id === this.tokens.get(auth));
    const path = url.pathname;

    if (path === "/auth/v1/token" && url.searchParams.get("grant_type") === "password") {
      const u = this.users.find((x) => x.email === body.email && x.password === body.password);
      if (!u) return json(400, { code: 400, error_code: "invalid_credentials", msg: "Invalid login credentials" });
      if (!u.confirmed) return json(400, { code: 400, error_code: "email_not_confirmed", msg: "Email not confirmed" });
      return json(200, this.session(u));
    }
    if (path === "/auth/v1/token") {
      const uid = this.tokens.get(String(body?.refresh_token ?? "").replace(/^ref-/, ""));
      const u = this.users.find((x) => x.id === uid);
      return u ? json(200, this.session(u)) : json(400, { msg: "Invalid Refresh Token" });
    }
    if (path === "/auth/v1/signup") {
      if (this.users.some((u) => u.email === body.email)) return json(422, { code: 422, error_code: "user_already_exists", msg: "User already registered" });
      const u = this.addUser(body.email, body.password, body.data?.name);
      if (this.confirmEmail) {
        u.confirmed = false;
        return json(200, this.userJson(u));
      }
      return json(200, this.session(u));
    }
    if (path === "/auth/v1/recover") return json(200, {});
    if (path === "/auth/v1/logout") return route.fulfill({ status: 204, headers: cors });
    if (path === "/auth/v1/user") {
      if (!me) return json(401, { msg: "invalid JWT" });
      if (req.method() === "PUT" && body?.password) me.password = body.password;
      return json(200, this.userJson(me));
    }
    if (path === "/rest/v1/olimpo_data") {
      if (!me) return json(401, { message: "JWT expired" });
      const rows = this.data.get(me.id) ?? new Map();
      this.data.set(me.id, rows);
      if (req.method() === "GET") return json(200, [...rows.entries()].map(([key, value]) => ({ key, value, updated_at: this.stamps.get(`${me.id}:${key}`) })));
      if (req.method() === "POST") {
        this.upserts++;
        for (const r of Array.isArray(body) ? body : [body]) {
          rows.set(r.key, r.value);
          this.stamps.set(`${me.id}:${r.key}`, new Date().toISOString()); // como o gatilho do banco real
        }
        return json(201, undefined);
      }
    }
    return json(404, { message: `rota não simulada: ${req.method()} ${path}` });
  }
}
