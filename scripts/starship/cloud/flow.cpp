// The cloud of a launch or a landing as a moving fluid (incompressible Euler equations with heat that lifts).
//   flow <paths.txt> <launch|booster|ship> <cell metres> <out folder> <times file>
#include <chrono>
#include <sstream>

#include "cloud.hpp"

struct State {
  float t, y, ax, ay, az, engines, throttle, x, z;
};
struct Path {
  std::vector<State> states;
  Path(const char* file, const std::string& stage) {
    std::ifstream in(file);
    std::string line, name;
    while (std::getline(in, line)) {
      std::istringstream row(line);
      State s;
      row >> name >> s.t >> s.x >> s.y >> s.z >> s.ax >> s.ay >> s.az >> s.engines >> s.throttle;
      if (name == stage) states.push_back(s);
    }
  }
  State at(float t) const {
    size_t k = 0;
    while (k + 2 < states.size() && states[k + 1].t <= t) k++;
    const State &a = states[k], &b = states[k + 1];
    const float s = clampf((t - a.t) / (b.t - a.t), 0, 1);
    State out = a;
    out.t = t;
    out.x = mix(a.x, b.x, s);
    out.y = mix(a.y, b.y, s);
    out.z = mix(a.z, b.z, s);
    out.throttle = mix(a.throttle, b.throttle, s);
    return out;
  }
};

// The trench on the map, the wind of the day (KBRO), metres per second at 10 m
const float TRENCH = 33.81f * float(M_PI) / 180, REACH = 40, HALF = 9;
struct Scene {
  std::string stage;
  float from, to, wet, windFrom, wind;
};
const Scene SCENES[] = {
    {"launch", -16, 34, -16, 100, 4.1f}, {"booster", 366, 410, 372, 100, 4.1f}, {"ship", 81113, 81148, 81113, 180, 10.3f}};

struct Flow {
  Box b;
  Field u, v, w, smoke, heat, fire, a1, a2, a3, a4, a5, a6, t1, t2;
  float windX, windZ;
  std::vector<Box> levels;
  std::vector<Field> P, R;

  Flow(Box box, const Scene& scene) : b(box) {
    for (Field* f : {&u, &v, &w, &smoke, &heat, &fire, &a1, &a2, &a3, &a4, &a5, &a6, &t1, &t2}) f->assign(b.size(), 0);
    const float to = (scene.windFrom + 180) * float(M_PI) / 180, east = std::sin(to) * scene.wind, south = -std::cos(to) * scene.wind;
    windX = east * std::cos(TRENCH) + south * std::sin(TRENCH);
    windZ = -east * std::sin(TRENCH) + south * std::cos(TRENCH);
    inParallel(b.nz, [&](int k) {
      for (int j = 0; j < b.ny; j++)
        for (int i = 0; i < b.nx; i++) {
          const float s = shear(b.y(j));
          u[b.at(i, j, k)] = windX * s;
          w[b.at(i, j, k)] = windZ * s;
        }
    });
    for (Box l = b;; l = {l.nx / 2, l.ny / 2, l.nz / 2, l.h * 2}) {
      levels.push_back(l);
      P.emplace_back(l.size(), 0.f);
      R.emplace_back(l.size(), 0.f);
      if (l.nx % 2 || l.ny % 2 || l.nz % 2 || std::min({l.nx, l.ny, l.nz}) <= 5) break;
    }
  }
  static float shear(float y) { return std::log(std::max(1.f, y) / 0.05f + 1) / std::log(10 / 0.05f + 1); }

  // u sits on the lower face of its cell along the trench, v below, w across
  void speedAt(float x, float y, float z, float& su, float& sv, float& sw) const {
    su = sample(u, b, x + 0.5f, y, z);
    sv = sample(v, b, x, y + 0.5f, z);
    sw = sample(w, b, x, y, z + 0.5f);
  }

  /** One field carried along: forwards, back again, and corrected by what that changed. */
  void carry(const Field& in, Field& out, Field& there, Field& back, float ox, float oy, float oz, float dt, bool isScalar) const {
    const float s = dt / b.h;
    auto trace = [&](const Field& f, Field& to, float way) {
      inParallel(b.nz, [&](int k) {
        for (int j = 0; j < b.ny; j++)
          for (int i = 0; i < b.nx; i++) {
            const float x = i + ox, y = j + oy, z = k + oz;
            float a, c, e;
            speedAt(x, y, z, a, c, e);
            speedAt(x - way * 0.5f * s * a, y - way * 0.5f * s * c, z - way * 0.5f * s * e, a, c, e);
            const float px = x - way * s * a - ox, py = y - way * s * c - oy, pz = z - way * s * e - oz;
            const bool isOut = px < -0.5f || pz < -0.5f || px > b.nx - 0.5f || pz > b.nz - 0.5f || py > b.ny - 0.5f;
            to[b.at(i, j, k)] = isOut && isScalar ? 0 : sample(f, b, px, py, pz);
          }
      });
    };
    trace(in, there, 1);
    trace(there, back, -1);
    inParallel(b.nz, [&](int k) {
      for (int j = 0; j < b.ny; j++)
        for (int i = 0; i < b.nx; i++) {
          const size_t n = b.at(i, j, k);
          const float x = i + ox, y = j + oy, z = k + oz;
          float a, c, e;
          speedAt(x, y, z, a, c, e);
          speedAt(x - 0.5f * s * a, y - 0.5f * s * c, z - 0.5f * s * e, a, c, e);
          const int pi = int(clampf(x - s * a - ox, 0, b.nx - 1.001f)), pj = int(clampf(y - s * c - oy, 0, b.ny - 1.001f)),
                    pk = int(clampf(z - s * e - oz, 0, b.nz - 1.001f));
          float low = 1e30f, high = -1e30f;
          for (int q = 0; q < 8; q++) {
            const float f = in[b.at(pi + (q & 1), pj + ((q >> 1) & 1), pk + (q >> 2))];
            low = std::min(low, f);
            high = std::max(high, f);
          }
          out[n] = clampf(there[n] + 0.5f * (in[n] - back[n]), low, high);
        }
    });
  }

  /** The neighbours' pressure. Around the box it is that of still air, on the face of the last cell; the ground lets nothing through. */
  static inline void around(const Box& g, const Field& p, int i, int j, int k, float& sum, float& many) {
    const size_t n = g.at(i, j, k), dz = size_t(g.nx) * g.ny;
    sum = 0;
    many = 0;
    auto side = [&](bool isInside, size_t m) {
      if (isInside) {
        sum += p[m];
        many += 1;
      } else
        many += 2;
    };
    side(i > 0, n - 1);
    side(i < g.nx - 1, n + 1);
    side(k > 0, n - dz);
    side(k < g.nz - 1, n + dz);
    side(j < g.ny - 1, n + g.nx);
    if (j > 0) {
      sum += p[n - g.nx];
      many += 1;
    }
  }
  void smoothPressure(int l, int colour) {
    const Box& g = levels[l];
    Field &p = P[l], &r = R[l];
    const float hh = g.h * g.h;
    inParallel(g.nz, [&](int k) {
      for (int j = 0; j < g.ny; j++)
        for (int i = (j + k + colour) & 1; i < g.nx; i += 2) {
          const size_t n = g.at(i, j, k);
          float sum, many;
          around(g, p, i, j, k, sum, many);
          p[n] = (sum - hh * r[n]) / many;
        }
    });
  }
  void cycle(int l) {
    const bool isLast = l + 1 == int(levels.size());
    for (int s = 0; s < (isLast ? 30 : 2); s++) {
      smoothPressure(l, 0);
      smoothPressure(l, 1);
    }
    if (isLast) return;
    const Box &g = levels[l], &c = levels[l + 1];
    Field &p = P[l], &r = R[l], &rc = R[l + 1], &pc = P[l + 1];
    const float hh = 1 / (g.h * g.h);
    inParallel(c.nz, [&](int k) {
      for (int j = 0; j < c.ny; j++)
        for (int i = 0; i < c.nx; i++) {
          float sum = 0;
          for (int q = 0; q < 8; q++) {
            const int fi = 2 * i + (q & 1), fj = 2 * j + ((q >> 1) & 1), fk = 2 * k + (q >> 2);
            const size_t n = g.at(fi, fj, fk);
            float s, many;
            around(g, p, fi, fj, fk, s, many);
            sum += r[n] - (s - many * p[n]) * hh;
          }
          rc[c.at(i, j, k)] = sum / 8;
          pc[c.at(i, j, k)] = 0;
        }
    });
    cycle(l + 1);
    inParallel(g.nz, [&](int k) {
      for (int j = 0; j < g.ny; j++)
        for (int i = 0; i < g.nx; i++) p[g.at(i, j, k)] += pc[c.at(i / 2, j / 2, k / 2)];
    });
    for (int s = 0; s < 2; s++) {
      smoothPressure(l, 1);
      smoothPressure(l, 0);
    }
  }

  /** Makes the air flow around itself: nothing is squeezed, except where fire swells it (`swell`, per second). */
  void project(const Field& swell) {
    const size_t dz = size_t(b.nx) * b.ny;
    const float s = 1 / b.h;
    Field& r = R[0];
    inParallel(b.nz, [&](int k) {
      for (int j = 0; j < b.ny; j++)
        for (int i = 0; i < b.nx; i++) {
          const size_t n = b.at(i, j, k);
          if (j == 0) v[n] = 0;
          const float right = i < b.nx - 1 ? u[n + 1] : u[n], top = j < b.ny - 1 ? v[n + b.nx] : v[n],
                      far = k < b.nz - 1 ? w[n + dz] : w[n];
          r[n] = (right - u[n] + top - (j ? v[n] : 0) + far - w[n]) * s - swell[n];
        }
    });
    for (int c = 0; c < 4; c++) cycle(0);
    const Field& p = P[0];
    inParallel(b.nz, [&](int k) {
      for (int j = 0; j < b.ny; j++)
        for (int i = 0; i < b.nx; i++) {
          const size_t n = b.at(i, j, k);
          u[n] -= (i ? p[n] - p[n - 1] : 2 * p[n]) * s;
          if (j) v[n] -= (p[n] - p[n - b.nx]) * s;
          w[n] -= (k ? p[n] - p[n - dz] : 2 * p[n]) * s;
        }
    });
  }

  /** Small whirls that the coarse cells wear down are fed again. */
  void confine(float strength, float dt) {
    const size_t dz = size_t(b.nx) * b.ny;
    const float s = 0.5f / b.h;
    inParallel(b.nz - 2, [&](int k0) {
      const int k = k0 + 1;
      for (int j = 1; j < b.ny - 1; j++)
        for (int i = 1; i < b.nx - 1; i++) {
          const size_t n = b.at(i, j, k);
          const float x = (w[n + b.nx] - w[n - b.nx] - v[n + dz] + v[n - dz]) * s, y = (u[n + dz] - u[n - dz] - w[n + 1] + w[n - 1]) * s,
                      z = (v[n + 1] - v[n - 1] - u[n + b.nx] + u[n - b.nx]) * s;
          a1[n] = x;
          a2[n] = y;
          a3[n] = z;
          a4[n] = std::sqrt(x * x + y * y + z * z);
        }
    });
    inParallel(b.nz - 4, [&](int k0) {
      const int k = k0 + 2;
      for (int j = 2; j < b.ny - 2; j++)
        for (int i = 2; i < b.nx - 2; i++) {
          const size_t n = b.at(i, j, k);
          if (smoke[n] < 0.01f) continue;
          float gx = a4[n + 1] - a4[n - 1], gy = a4[n + b.nx] - a4[n - b.nx], gz = a4[n + dz] - a4[n - dz];
          const float l = 1 / (std::sqrt(gx * gx + gy * gy + gz * gz) + 1e-5f);
          gx *= l;
          gy *= l;
          gz *= l;
          const float f = strength * b.h * dt;
          u[n] += f * (gy * a3[n] - gz * a2[n]);
          v[n] += f * (gz * a1[n] - gx * a3[n]);
          w[n] += f * (gx * a2[n] - gy * a1[n]);
        }
    });
  }
};

/** Smooth random numbers in space and time. */
float wobble(float x, float y, float z, float t, int seed) {
  auto lattice = [&](int i, int j, int k, int l) {
    uint32_t n = i * 73856093u ^ j * 19349663u ^ k * 83492791u ^ l * 2654435761u ^ seed * 97531u;
    n = (n ^ (n >> 13)) * 1274126177u;
    return float((n ^ (n >> 16)) & 0xffff) / 32768.f - 1;
  };
  const float p[4] = {x, y, z, t};
  int i[4];
  float f[4];
  for (int a = 0; a < 4; a++) {
    i[a] = int(std::floor(p[a]));
    f[a] = p[a] - i[a];
    f[a] = f[a] * f[a] * (3 - 2 * f[a]);
  }
  float sum = 0;
  for (int q = 0; q < 16; q++) {
    float share = 1;
    for (int a = 0; a < 4; a++) share *= (q >> a) & 1 ? f[a] : 1 - f[a];
    sum += share * lattice(i[0] + (q & 1), i[1] + ((q >> 1) & 1), i[2] + ((q >> 2) & 1), i[3] + (q >> 3));
  }
  return sum;
}

int main(int argc, char** argv) {
  if (argc < 6) {
    fprintf(stderr, "flow paths scene cell out times\n");
    return 1;
  }
  const std::string name = argv[2];
  const float cell = std::atof(argv[3]);
  const std::string out = argv[4];
  const Scene scene = *std::find_if(std::begin(SCENES), std::end(SCENES), [&](const Scene& s) { return s.stage == name; });
  const Path path(argv[1], name == "ship" ? "ship" : "booster");
  std::vector<float> times;
  {
    std::ifstream in(argv[5]);
    float t;
    while (in >> t) times.push_back(t);
  }
  const bool isLaunch = name == "launch";
  const float length = isLaunch ? 1440 : 800, width = isLaunch ? 800 : 640, height = isLaunch ? 480 : 240;
  auto even = [&](float metres) { return std::max(16, int(std::round(metres / cell / 16)) * 16); };
  Flow f({even(length), even(height), even(width), cell}, scene);
  const Box& b = f.b;
  printf("%d x %d x %d\n", b.nx, b.ny, b.nz);
  const float limit = isLaunch ? 0.1f : 0.125f;
  float t = scene.from;
  size_t next = 0;
  Field swell(b.size(), 0.f);
  while (next < times.size() && times[next] < t) next++;
  const auto begun = std::chrono::steady_clock::now();
  for (int step = 0; next < times.size(); step++) {
    const float dt = std::min(limit, std::max(1e-3f, times[next] - t));
    t += dt;
    const State s = path.at(t);
    const float thrust = s.throttle * s.engines / 33,
                power = isLaunch ? s.throttle * std::sqrt(s.engines / 33) : thrust * 1.3f;  // as a share of all 33
    const float intoTrench = power * (1 - smooth(s.y, 45, isLaunch ? 210 : 160)),
                ontoPad = power * (1 - smooth(s.y, 130, 420)) * smooth(s.y, 16, 60);
    const float water = t > scene.wet ? smooth(t, scene.wet, scene.wet + 3) : 0;
    const bool isBurning = power > 0.02f;
    // ── What the engines and the water add ──
    inParallel(b.nz, [&](int k) {
      const float z = b.z(k);
      for (int j = 0; j < b.ny; j++) {
        const float y = b.y(j);
        for (int i = 0; i < b.nx; i++) {
          const float x = b.x(i);
          const size_t n = b.at(i, j, k);
          swell[n] = 0;
          const float along = std::fabs(x) - REACH, side = x > 0 ? 1.f : -1.f;
          const float mouth = smooth(along, -10, -3) * (1 - smooth(along, 14, 22)) * (1 - smooth(std::fabs(z), HALF - 2, HALF + 3.5f)) *
                              (1 - smooth(y, 10, 21));
          if (mouth > 0.01f) {
            const float n1 = wobble(x / 11, y / 9, z / 9, t * 3.1f, 1), n2 = wobble(x / 14, y / 12, z / 10, t * 2.3f, 2),
                        n3 = wobble(x / 9, y / 9, z / 12, t * 2.7f, 3);
            const float fierce = std::sqrt(intoTrench), pace = 14 * water * (1 - fierce) + 182 * fierce;
            if (pace > 0.5f) {
              const float hold = mouth * (1 - std::exp(-dt * 14)), lift = fierce > 0.05f ? 0.74f + 0.4f * n2 : 0.5f + 0.25f * n2;
              f.u[n] = mix(f.u[n], side * pace * (0.86f + 0.42f * n1), hold);
              f.v[n] = mix(f.v[n], pace * lift, hold);
              f.w[n] = mix(f.w[n], pace * (0.46f * z / HALF + 0.42f * n3), hold);
              const float thick =
                  std::max((isLaunch ? 0.34f : 0.13f) * water * (0.7f + 0.6f * n1), smooth(intoTrench, 0, 0.2f) * (0.8f + 0.35f * n2));
              f.smoke[n] = std::max(f.smoke[n], thick * mouth);
              f.heat[n] = std::max(f.heat[n], 430 * intoTrench * mouth * (0.75f + 0.4f * n1));
              f.fire[n] = std::max(f.fire[n], intoTrench * mouth * (0.72f + 0.6f * n3));
              swell[n] += 2.4f * intoTrench * mouth;
            }
          }
          // Water sprayed over the deck before the start
          const float r = std::sqrt(x * x + z * z);
          if (water > 0 && r < 26 && y < 16) {
            const float n1 = wobble(x / 8, y / 8, z / 8, t * 2, 5);
            const float ring = smooth(r, 7, 12) * (1 - smooth(r, 18, 26)) * (1 - smooth(y, 8, 16));
            f.smoke[n] = std::max(f.smoke[n], (isLaunch ? 0.2f : 0.1f) * water * ring * std::max(0.f, 0.5f + n1));
          }
          if (!isBurning) continue;
          // The flame itself: a stream of gas down to the ground, which drags the air along
          const float dx = x - (s.x * std::cos(TRENCH) + s.z * std::sin(TRENCH)),
                      dz = z - (-s.x * std::sin(TRENCH) + s.z * std::cos(TRENCH)), away = std::sqrt(dx * dx + dz * dz);
          if (away < 24 && y > 50 && t > 4)
            f.smoke[n] *= std::exp(-dt * 3 * (1 - smooth(away, 14, 24)) * smooth(y, 50, 90));  // drops dry up in the hot gas
          const float below = s.y - y;
          const float reach = 210 * std::sqrt(power);
          if (below > 0 && below < reach * 1.8f && away < 26) {
            const float wide = 6.5f + below * 0.03f;
            const float core = std::exp(-std::pow(away / wide, 4.f)) * (1 - smooth(below, reach * 0.8f, reach * 1.8f));
            if (core > 0.02f) {
              const float hold = core * (1 - std::exp(-dt * 10));
              f.v[n] = mix(f.v[n], -150 * power, hold);
            }
          }
          // Where it hits the pad it spreads on all sides
          if (ontoPad > 0.01f && y < 20 && r > 8 && r < 44) {
            const float n1 = wobble(x / 10, y / 9, z / 10, t * 3, 7), n2 = wobble(x / 12, y / 9, z / 12, t * 2.6f, 8);
            const float ring = smooth(r, 9, 16) * (1 - smooth(r, 28, 44)) * (1 - smooth(y, 9, 20)),
                        hold = ring * (1 - std::exp(-dt * 9)) * std::sqrt(ontoPad);
            const float pace = 84 * std::sqrt(ontoPad) * (0.85f + 0.45f * n1);
            f.u[n] = mix(f.u[n], pace * x / r, hold);
            f.w[n] = mix(f.w[n], pace * z / r, hold);
            f.v[n] = mix(f.v[n], pace * (0.12f + 0.2f * n2), hold);
            f.smoke[n] = std::max(f.smoke[n], ring * smooth(ontoPad, 0, 0.25f) * (0.55f + 0.4f * n2));
            f.heat[n] = std::max(f.heat[n], 240 * ring * ontoPad);
            f.fire[n] = std::max(f.fire[n], 0.75f * ring * ontoPad * (0.6f + 0.6f * n1));
            swell[n] += 0.8f * ontoPad * ring;
          }
        }
      }
    });
    // ── Heat lifts, water drops weigh; both fade as the cloud mixes with the air ──
    const float g = 9.81f, cool = std::exp(-dt / 26), burn = std::exp(-dt / 0.85f), dry = dt * 0.0006f;
    inParallel(b.nz, [&](int k) {
      for (int j = 1; j < b.ny; j++)
        for (int i = 0; i < b.nx; i++) {
          const size_t n = b.at(i, j, k), m = n - b.nx;
          const float hot = 0.5f * (f.heat[n] + f.heat[m]), damp = 0.5f * (f.smoke[n] + f.smoke[m]);
          f.v[n] += dt * g * (hot / 300 - (hot < 3 ? damp * 0.03f : 0));
        }
    });
    inParallel(b.nz, [&](int k) {
      for (size_t n = b.at(0, 0, k); n < b.at(0, 0, k) + size_t(b.nx) * b.ny; n++) {
        f.heat[n] *= cool;
        f.fire[n] *= burn;
        f.smoke[n] = std::max(0.f, f.smoke[n] - dry);
      }
    });
    f.confine(isLaunch ? 0.34f : 0.3f, dt);
    // The wind goes on around the box
    inParallel(b.nz, [&](int k) {
      for (int j = 0; j < b.ny; j++)
        for (int i = 0; i < b.nx; i++) {
          const int edge = std::min({i, b.nx - 1 - i, k, b.nz - 1 - k});
          if (edge > 3) continue;
          const float hold = 0.5f * (1 - edge / 4.f), s = Flow::shear(b.y(j));
          const size_t n = b.at(i, j, k);
          f.u[n] = mix(f.u[n], f.windX * s, hold);
          f.w[n] = mix(f.w[n], f.windZ * s, hold);
          f.v[n] *= 1 - hold;
        }
    });
    f.project(swell);
    f.carry(f.smoke, f.a4, f.t1, f.t2, 0, 0, 0, dt, true);
    f.carry(f.heat, f.a5, f.t1, f.t2, 0, 0, 0, dt, true);
    f.carry(f.fire, f.a6, f.t1, f.t2, 0, 0, 0, dt, true);
    f.carry(f.u, f.a1, f.t1, f.t2, -0.5f, 0, 0, dt, false);
    f.carry(f.v, f.a2, f.t1, f.t2, 0, -0.5f, 0, dt, false);
    f.carry(f.w, f.a3, f.t1, f.t2, 0, 0, -0.5f, dt, false);
    f.smoke.swap(f.a4);
    f.heat.swap(f.a5);
    f.fire.swap(f.a6);
    f.u.swap(f.a1);
    f.v.swap(f.a2);
    f.w.swap(f.a3);
    if (t >= times[next] - 1e-3f) {
      char file[300];
      snprintf(file, sizeof file, "%s/%s-%02zu.raw", out.c_str(), name.c_str(), next);
      save(file, b, {&f.smoke, &f.fire, &f.heat, &f.u, &f.v, &f.w});
      double all = 0;
      float top = 0, fast = 0;
      for (int k = 0; k < b.nz; k++)
        for (int j = 0; j < b.ny; j++)
          for (int i = 0; i < b.nx; i++) {
            const size_t n = b.at(i, j, k);
            all += f.smoke[n];
            if (f.smoke[n] > 0.1f) top = std::max(top, b.y(j));
            fast = std::max(fast, std::fabs(f.u[n]));
          }
      printf("t %.2f  %.0f s  smoke %.0f thousand m3  top %.0f m  fastest %.0f m/s\n", t,
             std::chrono::duration<double>(std::chrono::steady_clock::now() - begun).count(), all * b.h * b.h * b.h / 1000, top, fast);
      fflush(stdout);
      next++;
    }
  }
  return 0;
}
