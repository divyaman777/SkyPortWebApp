// Shared by the solver and the light: a box of air cut into cells, and a crew of threads.
#pragma once
#include <algorithm>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <fstream>
#include <functional>
#include <string>
#include <thread>
#include <vector>

using Field = std::vector<float>;

inline int crew() {
  static int n = std::getenv("CREW") ? std::atoi(std::getenv("CREW")) : 8;
  return n;
}

template <class F>
void inParallel(int count, F work) {
  std::vector<std::thread> threads;
  const int many = std::min(crew(), count);
  for (int t = 0; t < many; t++)
    threads.emplace_back([=] {
      for (int k = count * t / many; k < count * (t + 1) / many; k++) work(k);
    });
  for (auto& thread : threads) thread.join();
}

/** Cells along the trench, upwards and across it. */
struct Box {
  int nx, ny, nz;
  float h;  // side of a cell, metres
  size_t size() const { return size_t(nx) * ny * nz; }
  size_t at(int i, int j, int k) const { return i + size_t(nx) * (j + size_t(ny) * k); }
  float x(float i) const { return (i + 0.5f - nx * 0.5f) * h; }
  float y(float j) const { return (j + 0.5f) * h; }
  float z(float k) const { return (k + 0.5f - nz * 0.5f) * h; }
};

inline float clampf(float v, float a, float b) { return v < a ? a : v > b ? b : v; }
inline float smooth(float v, float a, float b) {
  v = clampf((v - a) / (b - a), 0, 1);
  return v * v * (3 - 2 * v);
}
inline float mix(float a, float b, float s) { return a + (b - a) * s; }

/** Between the eight cells around a place that is given in cells. */
inline float sample(const Field& f, const Box& b, float x, float y, float z) {
  x = clampf(x, 0, b.nx - 1.001f);
  y = clampf(y, 0, b.ny - 1.001f);
  z = clampf(z, 0, b.nz - 1.001f);
  const int i = int(x), j = int(y), k = int(z);
  const float a = x - i, c = y - j, e = z - k;
  const float* p = f.data() + b.at(i, j, k);
  const size_t dy = b.nx, dz = size_t(b.nx) * b.ny;
  const float p00 = p[0] + (p[1] - p[0]) * a, p10 = p[dy] + (p[dy + 1] - p[dy]) * a;
  const float p01 = p[dz] + (p[dz + 1] - p[dz]) * a, p11 = p[dz + dy] + (p[dz + dy + 1] - p[dz + dy]) * a;
  const float q0 = p00 + (p10 - p00) * c, q1 = p01 + (p11 - p01) * c;
  return q0 + (q1 - q0) * e;
}

struct Random {
  uint64_t s;
  explicit Random(uint64_t seed) : s(seed * 0x9E3779B97F4A7C15ull + 0x1234567ull) {}
  uint64_t next() {
    s ^= s << 13;
    s ^= s >> 7;
    s ^= s << 17;
    return s;
  }
  float operator()() { return float(next() >> 40) * (1.0f / 16777216.0f); }
};

inline void save(const std::string& file, const Box& b, const std::vector<const Field*>& fields) {
  std::ofstream out(file, std::ios::binary);
  const int32_t head[4] = {b.nx, b.ny, b.nz, int32_t(fields.size())};
  out.write((const char*)head, sizeof head);
  out.write((const char*)&b.h, 4);
  for (auto* f : fields) out.write((const char*)f->data(), f->size() * 4);
}
inline std::vector<Field> load(const std::string& file, Box& b) {
  std::ifstream in(file, std::ios::binary);
  if (!in) {
    fprintf(stderr, "No %s\n", file.c_str());
    exit(1);
  }
  int32_t head[4];
  in.read((char*)head, sizeof head);
  in.read((char*)&b.h, 4);
  b.nx = head[0];
  b.ny = head[1];
  b.nz = head[2];
  std::vector<Field> fields(head[3], Field(b.size()));
  for (auto& f : fields) in.read((char*)f.data(), f.size() * 4);
  return fields;
}
