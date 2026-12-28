// How sunlight, skylight and the light of the fire spread inside a cloud: light particles are followed from scatter to scatter.
//   light <paths.txt> <launch|booster|ship> <flow file> <seconds after liftoff> <picture file>
#include <sstream>

#include "cloud.hpp"
struct Vec {
  float x, y, z;
};
inline Vec operator+(Vec a, Vec b) { return {a.x + b.x, a.y + b.y, a.z + b.z}; }
inline Vec operator*(Vec a, float s) { return {a.x * s, a.y * s, a.z * s}; }
inline Vec operator-(Vec a, Vec b) { return {a.x - b.x, a.y - b.y, a.z - b.z}; }
inline float dot(Vec a, Vec b) { return a.x * b.x + a.y * b.y + a.z * b.z; }
inline Vec unit(Vec a) { return a * (1 / std::sqrt(dot(a, a))); }
inline Vec cross(Vec a, Vec b) { return {a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x}; }
const float PI = float(M_PI), TRENCH = 33.81f * PI / 180;
inline Vec toBox(Vec p) { return {p.x * std::cos(TRENCH) + p.z * std::sin(TRENCH), p.y, -p.x * std::sin(TRENCH) + p.z * std::cos(TRENCH)}; }
inline Vec compass(float azimuth, float altitude) {
  azimuth *= PI / 180;
  altitude *= PI / 180;
  return toBox({std::cos(altitude) * std::sin(azimuth), std::sin(altitude), -std::cos(altitude) * std::cos(azimuth)});
}

const float THICK = 0.30f;  // share of light scattered in each metre of dense cloud, as if every scatter went all ways
const float KEPT = 0.996f;  // share of light that a scatter keeps
const float GROUND = 0.2f;  // share that the ground sends back
/** Drops of water hide what is behind them even when the cloud has mixed with ten times as much air. */
inline float seen(float smoke) { return smooth(smoke, 0.012f, 0.16f) * (0.45f + 0.55f * std::min(1.f, smoke * 1.6f)); }

struct Cloud {
  Box b;
  Field density;
  int mx, my, mz;
  std::vector<float> most;
  Box l;  // l: cells of the light, twice as large
  static const int M = 8;
  Cloud(Box box, Field d) : b(box), density(std::move(d)) {
    mx = (b.nx + M - 1) / M;
    my = (b.ny + M - 1) / M;
    mz = (b.nz + M - 1) / M;
    most.assign(size_t(mx) * my * mz, 0);
    for (int k = 0; k < b.nz; k++)
      for (int j = 0; j < b.ny; j++)
        for (int i = 0; i < b.nx; i++) {
          float& m = most[i / M + mx * (j / M + size_t(my) * (k / M))];
          m = std::max(m, density[b.at(i, j, k)]);
        }
    l = {b.nx / 2, b.ny / 2, b.nz / 2, b.h * 2};
  }
  float thick(Vec p) const {
    const float x = p.x / b.h + b.nx * 0.5f, y = p.y / b.h, z = p.z / b.h + b.nz * 0.5f;
    if (x < 0 || y < 0 || z < 0 || x >= b.nx || y >= b.ny || z >= b.nz) return 0;
    return THICK * density[b.at(int(x), int(y), int(z))];
  }
  float through(Vec from, Vec way, float reach) const {
    float sum = 0;
    const float step = b.h;
    for (float t = step * 0.5f; t < reach; t += step) {
      const Vec p = from + way * t;
      if (p.y > b.ny * b.h) break;
      sum += thick(p) * step;
      if (sum > 9) return 0;
    }
    return std::exp(-sum);
  }

  /** Follows one light particle. `heavy` is what it carries; adds up the light in every cell that it scatters in. */
  void follow(Vec p, Vec way, float heavy, Random& random, std::vector<float>& sum, bool countsFirst) const {
    const Vec half = {b.nx * b.h * 0.5f, b.ny * b.h, b.nz * b.h * 0.5f};
    bool isFirst = true;
    for (int events = 0; events < 4000; events++) {
      // The block of cells it is in, and the way out of it
      const float cx = (p.x + half.x) / (b.h * M), cy = p.y / (b.h * M), cz = (p.z + half.z) / (b.h * M);
      const int i = int(std::floor(cx)), j = int(std::floor(cy)), k = int(std::floor(cz));
      if (i < 0 || k < 0 || j >= my || i >= mx || k >= mz) return;
      if (j < 0) return;
      const float side = b.h * M;
      auto out = [&](float c, int n, float w) { return w > 1e-6f ? (n + 1 - c) * side / w : w < -1e-6f ? (n - c) * side / w : 1e9f; };
      const float edge = std::min({out(cx, i, way.x), out(cy, j, way.y), out(cz, k, way.z)}) + 1e-3f;
      const float highest = std::max(0.02f, THICK * most[i + mx * (j + size_t(my) * k)]);  // light is also counted where there is no cloud
      const float step = -std::log(1 - random()) / highest;
      if (step >= edge) {
        p = p + way * edge;
        if (p.y <= 0) {
          heavy *= GROUND;
          if (random() > 0.9f) return;
          heavy /= 0.9f;
          p.y = 0.01f;
          way = around(random, {0, 1, 0});
        }
        continue;
      }
      p = p + way * step;
      if (p.y <= 0) {
        p.y = 0.01f;
        heavy *= GROUND;
        way = around(random, {0, 1, 0});
        continue;
      }
      const float here = thick(p);
      if (!isFirst || countsFirst) {
        const int li = int((p.x + half.x) / l.h), lj = int(p.y / l.h), lk = int((p.z + half.z) / l.h);
        if (li >= 0 && lj >= 0 && lk >= 0 && li < l.nx && lj < l.ny && lk < l.nz) sum[l.at(li, lj, lk)] += heavy / highest;
      }
      if (random() * highest > here) continue;  // nothing was there
      isFirst = false;
      heavy *= KEPT;
      if (heavy < 0.02f) {
        if (random() > 0.3f) return;
        heavy /= 0.3f;
      }
      const float c = 2 * random() - 1, s = std::sqrt(1 - c * c), a = 2 * PI * random();
      way = {s * std::cos(a), c, s * std::sin(a)};
    }
  }
  /** Off a matt surface. */
  static Vec around(Random& random, Vec up) {
    const float a = 2 * PI * random(), r = std::sqrt(random());
    const Vec side = unit(std::fabs(up.y) > 0.5f ? cross(up, {1, 0, 0}) : cross(up, {0, 1, 0})), other = cross(up, side);
    return side * (r * std::cos(a)) + other * (r * std::sin(a)) + up * std::sqrt(std::max(0.f, 1 - r * r));
  }

  template <class F>
  Field trace(int count, bool countsFirst, F start) const {
    const int many = crew();
    std::vector<std::vector<float>> sums(many);
    inParallel(many, [&](int t) {
      sums[t].assign(l.size(), 0);
      Random random(t * 7919 + 17);
      for (int q = 0; q < count / many; q++) {
        Vec p, way;
        float heavy;
        if (start(random, p, way, heavy)) follow(p, way, heavy, random, sums[t], countsFirst);
      }
    });
    Field out(l.size(), 0);
    const float scale = 1 / (float(count / many * many) * l.h * l.h * l.h);
    for (auto& s : sums)
      for (size_t n = 0; n < out.size(); n++) out[n] += s[n] * scale;
    return out;
  }
};

/** Lays volumes side by side in one grey picture, slice by slice; components/starship/cloud-volume.ts takes it apart again. */
struct Sheet {
  int width = 1728, height = 0;
  std::vector<uint8_t> grey;
  template <class F>
  void add(int nx, int ny, int nz, int channels, F value) {
    const int columns = width / nx, tiles = nz * channels, rows = (tiles + columns - 1) / columns, top = height;
    height += rows * ny;
    grey.resize(size_t(width) * height, 0);
    inParallel(tiles, [&](int tile) {
      const int left = tile % columns * nx, above = top + tile / columns * ny;
      for (int j = 0; j < ny; j++)
        for (int i = 0; i < nx; i++)
          grey[left + i + size_t(width) * (above + j)] = uint8_t(clampf(value(tile / nz, i, j, tile % nz), 0, 1) * 255 + 0.5f);
    });
  }
};
/** Mean of a field over a cell that is `by` cells of the box wide. */
float mean(const Field& f, const Box& b, float by, int i, int j, int k) {
  const int n = std::max(2, int(std::ceil(by)));
  float sum = 0;
  for (int c = 0; c < n; c++)
    for (int a = 0; a < n; a++)
      for (int q = 0; q < n; q++)
        sum += sample(f, b, (i + (q + 0.5f) / n) * by - 0.5f, (j + (a + 0.5f) / n) * by - 0.5f, (k + (c + 0.5f) / n) * by - 0.5f);
  return sum / (n * n * n);
}

int main(int argc, char** argv) {
  const std::string stage = argv[2];
  Box b;
  auto raw = load(argv[3], b);
  const float time = std::atof(argv[4]);
  const bool isShip = stage == "ship";
  float sx = 0, sy = 0, sz = 0, power = 0;
  {
    std::ifstream in(argv[1]);
    std::string line, name;
    while (std::getline(in, line)) {
      std::istringstream row(line);
      float t, ax, ay, az, engines, throttle, x, y, z;
      row >> name >> t >> x >> y >> z >> ax >> ay >> az >> engines >> throttle;
      if (name == (isShip ? "ship" : "booster") && std::fabs(t - time) < 0.13f) {
        sx = x;
        sy = y;
        sz = z;
        power = throttle * engines / 33;
      }
    }
  }
  Field d(b.size());
  for (size_t n = 0; n < d.size(); n++) d[n] = seen(raw[0][n]);
  const Cloud cloud(b, d);
  const Box& l = cloud.l;
  const Vec sun = isShip ? compass(202.9f, 37) : compass(222.9f, 26.1f), foot = toBox({sx, sy, sz});
  const float X = b.nx * b.h, Y = b.ny * b.h, Z = b.nz * b.h;
  const int count = 5000000;
  // The part of the box that holds anything
  float low[3] = {1e9f, 0, 1e9f}, high[3] = {-1e9f, 0, -1e9f};
  for (int k = 0; k < b.nz; k++)
    for (int j = 0; j < b.ny; j++)
      for (int i = 0; i < b.nx; i++)
        if (d[b.at(i, j, k)] > 0.01f) {
          low[0] = std::min(low[0], b.x(i) - b.h);
          high[0] = std::max(high[0], b.x(i) + b.h);
          low[2] = std::min(low[2], b.z(k) - b.h);
          high[2] = std::max(high[2], b.z(k) + b.h);
          high[1] = std::max(high[1], b.y(j) + b.h);
        }
  if (high[0] < low[0]) {
    low[0] = low[2] = -20;
    high[0] = high[2] = 20;
    high[1] = 10;
  }
  // Light that started outside the box would be lost
  {
    const float edge[3] = {b.nx * b.h / 2 - 0.05f, b.ny * b.h - 0.05f, b.nz * b.h / 2 - 0.05f};
    for (int a = 0; a < 3; a++) {
      low[a] = std::max(low[a], a == 1 ? 0.f : -edge[a]);
      high[a] = std::min(high[a], edge[a]);
    }
  }
  const Vec middle = {(low[0] + high[0]) / 2, high[1] / 2, (low[2] + high[2]) / 2};
  const float radius = 0.5f * std::sqrt(std::pow(high[0] - low[0], 2.f) + high[1] * high[1] + std::pow(high[2] - low[2], 2.f));
  auto enters = [&](Vec& p, Vec way) {  // moves it to where it meets the box around the cloud
    float near = 0, far = 1e9f;
    const float o[3] = {p.x, p.y, p.z}, w[3] = {way.x, way.y, way.z};
    for (int a = 0; a < 3; a++) {
      if (std::fabs(w[a]) < 1e-6f) {
        if (o[a] < low[a] || o[a] > high[a]) return false;
        continue;
      }
      float t0 = (low[a] - o[a]) / w[a], t1 = (high[a] - o[a]) / w[a];
      if (t0 > t1) std::swap(t0, t1);
      near = std::max(near, t0);
      far = std::min(far, t1);
    }
    if (far <= near) return false;
    p = p + way * (near + 1e-2f);
    return true;
  };
  const Vec s1 = unit(cross(sun, {0, 1, 0})), s2 = cross(s1, sun);
  // Light on a surface that faces the Sun = 1
  Field bySun = cloud.trace(count, false, [&](Random& r, Vec& p, Vec& way, float& heavy) {
    const float a = 2 * PI * r(), q = radius * std::sqrt(r());
    p = middle + s1 * (q * std::cos(a)) + s2 * (q * std::sin(a)) + sun * (radius * 2);
    way = sun * -1;
    heavy = PI * radius * radius;
    return enters(p, way);
  });
  // A sky that sends 1 from everywhere
  Field bySky = cloud.trace(count, true, [&](Random& r, Vec& p, Vec& way, float& heavy) {
    const float c = r(), s = std::sqrt(1 - c * c), a = 2 * PI * r();
    const Vec from = {s * std::cos(a), c, s * std::sin(a)};
    const Vec e1 = unit(cross(from, {0.3f, 0.1f, 1})), e2 = cross(e1, from);
    const float b2 = 2 * PI * r(), q = radius * std::sqrt(r());
    p = middle + e1 * (q * std::cos(b2)) + e2 * (q * std::sin(b2)) + from * (radius * 2);
    way = from * -1;
    heavy = PI * radius * radius * 2 * PI;
    return enters(p, way);
  });
  // The fire: where gas still burns in the cloud, and the flame below the engines
  std::vector<float> steps;
  std::vector<uint32_t> which;
  double burning = 0;
  for (size_t n = 0; n < b.size(); n++) {
    const float f = raw[1][n];
    if (f < 0.03f) continue;
    burning += f * f * b.h * b.h * b.h;
    steps.push_back(float(burning));
    which.push_back(uint32_t(n));
  }
  const float column = 40000 * power,
              all = float(burning) * 3.2f + column * 2.4f;  // as much light at 100 m as the Sun gives, when 33 engines run
  Field byFire(l.size(), 0);
  if (all > 1)
    byFire = cloud.trace(count, true, [&](Random& r, Vec& p, Vec& way, float& heavy) {
      if (r() * all < column * 2.4f) {
        p = foot + Vec{(r() - 0.5f) * 10, -r() * 190 * std::sqrt(power), (r() - 0.5f) * 10};
        if (p.y < 0) p.y = r() * 14;
      } else {
        const size_t at =
            which[std::min(which.size() - 1, size_t(std::lower_bound(steps.begin(), steps.end(), r() * float(burning)) - steps.begin()))];
        p = {b.x(int(at % b.nx)) + (r() - 0.5f) * b.h, b.y(int(at / b.nx % b.ny)) + (r() - 0.5f) * b.h,
             b.z(int(at / b.nx / b.ny)) + (r() - 0.5f) * b.h};
      }
      const float c = 2 * r() - 1, s = std::sqrt(1 - c * c), a = 2 * PI * r();
      way = {s * std::cos(a), c, s * std::sin(a)};
      heavy = all;
      return p.x > -X / 2 && p.x < X / 2 && p.y < Y && p.z > -Z / 2 && p.z < Z / 2;
    });
  // Sunlight that comes straight in
  Field straight(l.size());
  inParallel(l.nz, [&](int k) {
    for (int j = 0; j < l.ny; j++)
      for (int i = 0; i < l.nx; i++) straight[l.at(i, j, k)] = cloud.through({l.x(i), l.y(j), l.z(k)}, sun, 1500);
  });
  for (Field* f : {&bySun, &bySky, &byFire})
    for (float& v : *f) v /= 4 * PI;
  {
    Sheet sheet;
    const float fine = 4.f / 3;
    const int nx = b.nx * 3 / 4, ny = b.ny * 3 / 4, nz = b.nz * 3 / 4;
    sheet.add(nx, ny, nz, 1, [&](int, int i, int j, int k) { return std::sqrt(mean(raw[0], b, fine, i, j, k)); });
    const Field* lights[4] = {&straight, &bySun, &bySky, &byFire};
    const float most[4] = {1, 0.5f, 1.25f, 4};
    sheet.add(nx / 2, ny / 2, nz / 2, 4,
              [&](int c, int i, int j, int k) { return std::sqrt(mean(*lights[c], l, fine, i, j, k) / most[c]); });
    sheet.add(nx / 4, ny / 4, nz / 4, 4, [&](int c, int i, int j, int k) {
      const float v = c == 3 ? mean(raw[1], b, fine * 4, i, j, k) : mean(raw[3 + c], b, fine * 4, i, j, k);
      return c == 3 ? std::sqrt(std::max(0.f, v)) : 0.5f + 0.5f * (v < 0 ? -1 : 1) * std::sqrt(std::min(1.f, std::fabs(v) / 200));
    });
    // Metres to the nearest cloud, so that rays may leap over clear air
    const int cx = nx / 4, cy = ny / 4, cz = nz / 4;
    const float coarse = b.h * 16 / 3;
    std::vector<uint8_t> isCloud(size_t(cx) * cy * cz, 0);
    for (int k = 0; k < b.nz; k++)
      for (int j = 0; j < b.ny; j++)
        for (int i = 0; i < b.nx; i++)
          if (raw[0][b.at(i, j, k)] > 0.004f || raw[1][b.at(i, j, k)] > 0.02f)
            isCloud[i * 3 / 16 + size_t(cx) * (j * 3 / 16 + size_t(cy) * (k * 3 / 16))] = 1;
    sheet.add(cx, cy, cz, 1, [&](int, int i, int j, int k) {
      float nearest = 400 * 400;
      for (int c = 0; c < cz; c++)
        for (int a = 0; a < cy; a++)
          for (int q = 0; q < cx; q++)
            if (isCloud[q + size_t(cx) * (a + size_t(cy) * c)]) {
              const float dx = std::max(0, std::abs(q - i) - 1) * coarse, dy = std::max(0, std::abs(a - j) - 1) * coarse,
                          dz = std::max(0, std::abs(c - k) - 1) * coarse;
              nearest = std::min(nearest, dx * dx + dy * dy + dz * dz);
            }
      return std::sqrt(nearest) / 400;
    });
    std::ofstream pgm(argv[5], std::ios::binary);
    pgm << "P5\n" << sheet.width << " " << sheet.height << "\n255\n";
    pgm.write((const char*)sheet.grey.data(), sheet.grey.size());
  }
}
