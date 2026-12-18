/* Continental drift, erosion, magma, sea level, terrain generation, the Earth's recorded drift. */
#include "sim.h"
#include <string.h>

void average_altitude(void)
{
    int32_t sum = 0;
    for (int i = 0; i < MAP_W * MAP_H; i++) sum += P.tileMap[i] & T_ALT;
    int avg = sum / (MAP_W * MAP_H);
    if (P.avgAltitude < avg || avg < P.avgAltitude - 1) P.avgAltitude = avg;
}

void set_sea_level(void)
{
    int land = 0;
    P.seaLevel = (int16_t)(P.seaOffset + P.iceLevel + P.avgAltitude);
    if (P.seaLevel < 0) P.seaLevel = 0;
    else if (P.seaLevel > 31) P.seaLevel = 31;
    if (T.tViewFollowsSea) P.viewSeaLevel = P.seaLevel;
    for (int x = 0; x < MAP_W; x++)
        for (int y = 0; y < MAP_H; y++) {
            uint16_t *t = &P.tileMap[TI(x, y)];
            if (P.seaLevel < (*t & T_ALT)) {
                *t &= ~T_OCEAN;
                land++;
            } else if (!(*t & T_OCEAN)) {                       /* newly flooded */
                *t = (*t & ~T_BIOME) | T_OCEAN;
                if (!(x & y & 1)) P.seaTemp[CI(x, y)] = P.airTemp[CI(x, y)];
                if (*t & T_TERRA) *t &= 0x80ff;                 /* terraformers drown */
            }
        }
    P.currentsDirty = 1;
    P.dirty[DIRTY_TERRAIN] = 1;
    P.dirty[DIRTY_SEATEMP] = 1;
    P.landArea = land ? land : 1;
}

/* one bit per 4x2 tiles: ocean or not; 16 snapshots deep (feeds the globe/drift view) */
void record_ocean_history(int n)
{
    uint8_t *h = P.altHistogram;
    for (int i = 15 - (n & 15); i > 0; i--) memcpy(h + i * 256, h + (i - 1) * 256, 256);
    for (int row = 0; row < 32; row++)
        for (int b = 0; b < 8; b++) {
            int v = 0;
            for (int k = 0; k < 8; k++)
                if (P.tileMap[TI(b * 16 + k * 2, row * 2)] & T_OCEAN) v |= 1 << k;
            h[row * 8 + b] = v;
        }
}

void clear_ocean_history(void)
{
    memset(P.altHistogram, 0, sizeof P.altHistogram);
    P.altHistCount = 0;
}

/* ---- magma currents: high nibble speed, bits 0-2 direction ---- */

static void magma_fill_x(int stepx, int stepy)
{
    int half = stepx / 2;
    for (int x = half; x < CO_W; x += stepx)
        for (int y = 0; y < CO_H; y += stepy) {
            int from = (rnd(2) ? half : -half) + x;
            if (from > 63) from -= 64;
            if (from < 0) from += 64;
            P.magmaMap[CC(x, y)] = P.magmaMap[CC(from, y)];
        }
}

static void magma_fill_y(int stepx, int stepy)
{
    int half = stepy / 2;
    for (int x = 0; x < CO_W; x += stepx)
        for (int y = half; y < CO_H; y += stepy) {
            int fy = (rnd(2) ? half : -half) + y, fx = x, pole = 0;
            if (fy > 31) { fy = (63 - stepy) - fy; fx += 32; pole = 1; }
            if (fy < 0) { fy = -fy; fx += 32; pole = 1; }
            if (fx > 63) fx -= 64;
            uint8_t m = P.magmaMap[CC(fx, fy)];
            if (pole) m = (m & 0xf0) | (uint8_t)T.tOpposite[m & 7];
            P.magmaMap[CC(x, y)] = m;
        }
}

void magma_generate(void)
{
    for (int x = 0; x < CO_W; x += 16)
        for (int y = 0; y < CO_H; y += 8) P.magmaMap[CC(x, y)] = rnd(256) & 0xf7;
    P.dirty[DIRTY_MAGMA] = 1;
    magma_fill_x(16, 8);
    magma_fill_y(8, 8);
    magma_fill_x(8, 4);
    magma_fill_y(4, 4);
    magma_fill_x(4, 2);
    magma_fill_y(2, 2);
    magma_fill_x(2, 1);
}

void magma_step(void)
{
    int n = P.pCoreHeat * 20;
    for (int i = 0; i < n; i++) {
        int x = rnd(64), y = rnd(32), d = rnd(4);
        uint8_t m;
        if (d == 0) m = P.magmaMap[CC((x + 1) & 63, y)];
        else if (d == 1) m = P.magmaMap[CC((x - 1) & 63, y)];
        else {
            int edge = d == 2 ? 31 : 0;
            if (y == edge) {                                    /* across the pole */
                m = P.magmaMap[CC((x + 32) & 63, edge)];
                m = (m & 0xf0) + (uint8_t)T.tOpposite[m & 7];
            } else m = P.magmaMap[CC(x, (d == 2 ? y + 1 : y - 1) & 31)];
        }
        P.magmaMap[CC(x, y)] = m;
    }
    P.dirty[DIRTY_MAGMA] = 1;
}

/* ---- continental drift ---- */

static void drift_move(int x, int y)
{
    uint8_t m = P.magmaMap[CI(x, y)];
    int nx = T.tDriftDX[m & 7] + x, ny = T.tDriftDY[m & 7] + y, speed = m >> 4;
    if (ny < 0) { ny = 0; nx += 64; }
    else if (ny > 63) { ny = 63; nx += 64; }
    nx &= 127;
    P.tileScratch[TI(x, y)] |= 8;                               /* moved */
    if (!(P.tileScratch[TI(nx, ny)] & 8) && T.tRate16[speed * 16 + P.driftPhase]) {
        P.driftDepth = (int16_t)(P.driftDepth + 1);
        if (P.driftDepth < 180) drift_move(nx, ny);             /* push the neighbour first */
    }
    /* the original decrements even when it did not recurse; the counter creeps down and finally wraps */
    P.driftDepth = (int16_t)(P.driftDepth - 1);

    uint16_t *a = &P.tileMap[TI(x, y)], *b = &P.tileMap[TI(nx, ny)];
    P.driftAltA = *a & T_ALT;
    P.driftAltB = *b & T_ALT;
    if (P.driftAltB < 4) *b = (*b & ~T_ALT) | P.driftAltA;
    else if (P.driftAltA >= 4) {
        if (speed + 16 <= P.driftAltA + P.driftAltB - 3) return;    /* too heavy: collision */
        *b = (*b & ~T_ALT) | P.driftAltB;
    }
    *a &= ~T_ALT;
}

void drift_step(void)
{
    P.driftPhase = (P.driftPhase + 1) & 15;
    for (int i = 0; i < MAP_W * MAP_H; i++) P.tileScratch[i] &= 0xf7;
    for (int x = 0; x < MAP_W; x++)
        for (int y = 0; y < MAP_H; y++)
            if (!(P.tileScratch[TI(x, y)] & 8) && T.tRate16[(P.magmaMap[CI(x, y)] & 0xf0) + P.driftPhase]) drift_move(x, y);
    P.dirty[DIRTY_TERRAIN] = 1;
}

void erosion_step(void)
{
    for (int x = 0; x < MAP_W; x++)
        for (int y = 0; y < MAP_H; y++) {
            int avg = ((P.tileMap[TI((x - 1) & 127, y)] & T_ALT) + (P.tileMap[TI((x + 1) & 127, y)] & T_ALT) +
                       (P.tileMap[TI(x, (y - 1) & 63)] & T_ALT) + (P.tileMap[TI(x, (y + 1) & 63)] & T_ALT) + 1) >> 2;
            int h = P.tileMap[TI(x, y)] & T_ALT;
            if (h == 0) {                                       /* gap torn open by the drift */
                if (avg < 2) h = rnd(P.pCoreHeat + 1);
                else if (avg < 4) h = (avg + 1) / 2;
                else h = (avg - 2) / 2 + 3;
            } else if (avg + 1 < h) h--;
            else if (h + 1 < avg) h++;
            P.tileScratch[TI(x, y)] = h;
        }
    for (int i = 0; i < MAP_W * MAP_H; i++) P.tileMap[i] = (P.tileMap[i] & ~T_ALT) | P.tileScratch[i];
    P.dirty[DIRTY_TERRAIN] = 1;
}

void random_volcano(void)
{
    int x = rnd(128), y = rnd(64);
    start_event(x, y, (P.tileMap[TI(x, y)] & T_ALT) < 2 ? EV_VOLCANO : EV_QUAKE);
    P.dirty[DIRTY_TERRAIN] = 1;
}

void random_meteor(void)
{
    if (rnd(16) < P.pMeteor) {
        int x = rnd(128);
        start_event(x, rnd(64), EV_METEOR);
    }
}

/* dead biomass becomes fossil fuel, eroding land atomic fuel; both decay by 1/32 */
void update_fuel_pools(void)
{
    P.fossilFuel = mul32(P.bioMass / 4 + P.fossilFuel, 31) / 32;
    P.atomicFuel = mul32(P.atomicFuel + P.landArea, 31) / 32;
}

void geology_step(int n)
{
    int k = n % 16;
    if (!P.earthDrift) {
        if (T.tRate16[P.pDrift * 16 + k]) drift_step();
        if (T.tRate16[P.pVolcano * 16 + k]) random_volcano();
        if (T.tRate16[P.pErosion * 16 + ((k + 7) & 15)]) erosion_step();
        magma_step();
        random_meteor();
    } else {
        if (n % 5 == 0) {
            earth_drift_apply();
            earth_drift_next();
        }
        earth_drift_blend();
    }
    average_altitude();
    set_sea_level();
    update_fuel_pools();
    record_ocean_history(n);
}

/* ---- random terrain ---- */

static int alt_at(int x, int y)
{
    if (y < 0) { y = 0; x += 64; }
    if (y > 63) { y = 63; x += 64; }
    if (x < 0) x = 128 - x;                                     /* sic: mirrors instead of wrapping */
    if (x > 127) x -= 128;
    return P.tileMap[TI(x, y)] & T_ALT;
}

static void fractal_terrain(int step, int amp)
{
    for (int x = 0; x < MAP_W; x += step)
        for (int y = 0; y < MAP_H; y += step) {
            int xOn = !(x & amp), yOn = !(y & amp), h;
            if (xOn && yOn) continue;
            int r = rnd(amp) - step;
            if (yOn) h = (alt_at(x + step, y) + alt_at(x - step, y)) >> 1;
            else if (xOn) h = (alt_at(x, y - step) + alt_at(x, y + step)) >> 1;
            else h = (alt_at(x + step, y - step) + alt_at(x - step, y - step) + alt_at(x + step, y + step) + alt_at(x - step, y + step)) >> 2;
            h += r;
            if (h < 1) h = 1;
            if (h > 31) h = 31;
            P.tileMap[TI(x, y)] = h;
        }
}

void generate_terrain(int rough)
{
    memcpy(P.terrainSeed, P.rngState, sizeof P.terrainSeed);
    for (int x = 0; x < MAP_W; x += 16)
        for (int y = 0; y < MAP_H; y += 16) {
            int h = rnd(2) ? rnd(4) + 1 : rough - rnd(4);
            P.tileMap[TI(x, y)] = (uint16_t)h;
        }
    fractal_terrain(8, 15);
    fractal_terrain(4, 7);
    fractal_terrain(2, 3);
    fractal_terrain(1, 1);
    average_altitude();
    P.seaOffset = (int16_t)(P.seaLevel - P.avgAltitude);
    set_sea_level();
}

/* ---- end of the world ---- */

void smooth_terrain(void)
{
    for (int x = 0; x < MAP_W; x++)
        for (int y = 0; y < MAP_H; y++) {
            int sum = 0;
            for (int k = 0; k < 4; k++) {
                int nx = T.tStepX[k] + x, ny = T.tStepY[k] + y;
                if (nx < 0) nx = 127;
                if (ny < 0) ny = 63;
                if (nx > 127) nx = 0;
                if (ny > 63) ny = 0;
                sum += P.tileMap[TI(nx, ny)] & T_ALT;
            }
            P.tileScratch[TI(x, y)] = ((P.tileMap[TI(x, y)] & T_ALT) + (sum >> 2)) >> 1;
        }
    for (int i = 0; i < MAP_W * MAP_H; i++) P.tileMap[i] = (P.tileMap[i] & ~T_ALT) | P.tileScratch[i];
}

void scramble_terrain(void)
{
    for (int i = 0; i < MAP_W * MAP_H; i++) {
        int h = rnd(31);
        P.tileMap[i] = (P.tileMap[i] & ~T_ALT) | h;
    }
    smooth_terrain();
}

void sterilize(void)
{
    for (int i = 0; i < MAP_W * MAP_H; i++) P.tileMap[i] &= T_OCEAN | T_ALT;
    memset(P.lifeMap, 0, sizeof P.lifeMap);
}

/* ---- the Earth's recorded continental drift (resource type 9, ids 1000-1031; 64 x 32 nibbles) ---- */

void load_earth_frame(int frame)
{
    int size = 0;
    const uint8_t *d = sim_res ? sim_res(9, 1000 + (frame > 31 ? 31 : frame), &size) : 0;
    if (d && size >= 1024) memcpy(P.earthMap, d, 1024);
}

/* sets the altitude of one 2 x 2 block; step: move by one towards the target instead */
static void set_block(int x, int y, int target, int step)
{
    if (step) {
        int h = P.tileMap[TI(x, y)] & T_ALT;
        if (h == target) return;
        target = h < target ? h + 1 : h - 1;
    }
    for (int k = 0; k < 4; k++) {
        uint16_t *t = &P.tileMap[TI(x + (k & 1), y + (k >> 1))];
        *t = (*t & ~T_ALT) | target;
    }
}

static void earth_blocks(int step)
{
    const uint8_t *e = P.earthMap;
    for (int y = 0; y < 64; y += 2)
        for (int x = 0; x < 128; x += 4, e++) {
            set_block(x, y, (*e & 15) * 2, step);
            set_block(x + 2, y, *e >> 3, step);
        }
}

void earth_drift_apply(void) { earth_blocks(0); }

void earth_drift_blend(void)
{
    earth_blocks(1);
    set_sea_level();
}

void earth_drift_next(void)
{
    if (P.earthFrame < 31) P.earthFrame++;
    else {                                                      /* present day reached: free drift from here on */
        magma_generate();
        P.earthDrift = 0;
    }
    load_earth_frame(P.earthFrame);
    set_sea_level();
}

void earth_drift_init(void)
{
    P.earthFrame = 3;
    load_earth_frame(2);
    earth_drift_apply();
    P.seaOffset = 1;
    set_sea_level();
}

/* modern Earth: fills the ocean history from the recorded maps */
void earth_history(void)
{
    for (int i = 0; i < 16; i++) {
        load_earth_frame(21 - i);
        for (int k = 0; k < 256; k++) {
            int v = 0;
            for (int j = 0; j < 4; j++) {
                uint8_t e = P.earthMap[k * 4 + j];
                if ((e & 15) < 3) v |= 1 << (j * 2);
                if ((e & 0xf0) < 0x30) v |= 2 << (j * 2);
            }
            P.altHistogram[i * 256 + k] = v;
        }
    }
}
