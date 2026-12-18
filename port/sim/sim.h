/* SimEarth simulation core: faithful C translation of the 1991 Windows version.
 * No I/O, no UI. All state lives in P (Planet), all rule tables in T (Tables).
 * Map is 128 x 64, coarse maps are 64 x 32; x wraps around, crossing a pole shifts x by half the map. */
#ifndef SIM_H
#define SIM_H
#include "state.h"

#define API __attribute__((visibility("default")))

enum { MAP_W = 128, MAP_H = 64, CO_W = 64, CO_H = 32 };
/* tileMap bits */
enum { T_ALT = 0x001f, T_BIOME = 0x00e0, T_POP = 0x0300, T_TECH = 0x1c00, T_CITY = 0x1f00,
       T_TERRA = 0x2000, T_TRAVEL = 0x4000, T_OCEAN = 0x8000, T_HUMAN = 0x3f00 };
enum { AGE_OVER = 0, AGE_GEOLOGIC, AGE_EVOLUTION, AGE_CIVILIZATION, AGE_TECHNOLOGY, AGE_DAISYWORLD, AGE_TERRAFORM };
enum { SC_RANDOM = 4, SC_AQUARIUM, SC_STAG, SC_CAMBRIAN, SC_EARTH, SC_MARS, SC_VENUS, SC_DAISY };
enum { N2 = 0, O2, DUST, H2O, CO2, CH4 };
/* event map: high nibble type, low nibble duration or direction; the *_W types are the same events heading west/not yet moved */
enum { EV_HURRICANE = 0, EV_TIDAL, EV_METEOR, EV_VOLCANO, EV_ATOMIC, EV_FIRE, EV_QUAKE, EV_WAR, EV_RADIATION, EV_9, EV_10, EV_PLAGUE,
       EV_SMOG, EV_HURRICANE_W, EV_TIDAL_W, EV_PLAGUE_W };
enum { DIRTY_TERRAIN = 0, DIRTY_EVENTS, DIRTY_MAGMA, DIRTY_3, DIRTY_SEATEMP, DIRTY_CURRENT, DIRTY_AIRTEMP, DIRTY_RAIN, DIRTY_WIND };

#define TI(x, y) ((x) * 64 + (y))                 /* tile index */
#define CI(x, y) (((x) >> 1) * 32 + ((y) >> 1))   /* coarse index from tile coordinates */
#define CC(x, y) ((x) * 32 + (y))                 /* coarse index from coarse coordinates */

/* the four tiles of a coarse cell lose cities, roads and terraformers */
void raze_cell(int cx, int cy);
/* neighbour for spreading life and cities: bits 0-1 direction, bits 2-3 distance; 0 if the distance is 0 */
int hop(unsigned seq, int x, int y, int *nx, int *ny);
void count_terraformer(uint16_t tile);

/* messages to the user interface; the simulation never waits for an answer */
typedef enum { MSG_CENTER = 1, MSG_CLASS_APPEARED, MSG_TECH_REACHED, MSG_ALERT, MSG_STORY, MSG_SOUND, MSG_HINT, MSG_AGE, MSG_MOOD,
               MSG_FACE, MSG_DATE, MSG_CIV_EVENT, MSG_EVENT } SimMsg;
typedef void (*SimMsgFn)(int kind, int a, int b, int c);
extern API SimMsgFn sim_msg;
void msg(int kind, int a, int b, int c);
static inline int32_t mul32(int32_t a, int32_t b) { return (int32_t)((uint32_t)a * (uint32_t)b); }  /* wraps like the original */

/* resources (continental maps) come from the user's game files */
typedef const uint8_t *(*SimResFn)(int type, int id, int *size);
extern API SimResFn sim_res;

/* base.c */
API int rnd(int n);
API int rnd_max2(int n);
API int rnd_min2(int n);
API int rnd_min2_signed(int n);
API void set_date(int32_t myr, int32_t yr);
API void advance_date(int32_t dyears);
API void set_history(int idx, int32_t value);
API void clear_history(void);
API void mark_all_dirty(void);
API void init_sliders(int level);
API void apply_sliders(void);
API void show_hint(int hint);
/* geology.c */
API void geology_step(int n);
API void random_meteor(void);
API void update_fuel_pools(void);
API void record_ocean_history(int n);
API void clear_ocean_history(void);
API void magma_generate(void);
API void magma_step(void);
API void drift_step(void);
API void erosion_step(void);
API void random_volcano(void);
API void average_altitude(void);
API void set_sea_level(void);
API void generate_terrain(int rough);
API void earth_drift_init(void);
API void earth_drift_next(void);
API void earth_drift_blend(void);
API void earth_drift_apply(void);
API void earth_history(void);
API void load_earth_frame(int frame);
API void smooth_terrain(void);
API void scramble_terrain(void);
API void sterilize(void);
/* atmosphere.c */
API void gas_cycle(void);
API void update_atmosphere(void);
API void ignite_fires_n(int n);
API int32_t gas_to_graph(int32_t gas);
API void update_ice_age(void);
/* climate.c */
API void solar_heat_simple(void);
API void solar_heat_full(void);
API void geologic_climate(void);
API void diffuse_sea_temp(void);
API void diffuse_air_temp(void);
API void boil_oceans(void);
API void sea_heats_air(void);
API void wind_step(void);
API void current_step(void);
API void rain_step(void);
API void daisy_climate(void);
/* life.c */
API int biome_for_tile(int x, int y);
API int biome_for_new_tile(int x, int y);
API void life_step(int x, int y);
API int life_spread(int x, int y, int life);
API void ocean_life_step(int x, int y);
API int ocean_life_spread(int x, int y, int life);
API void geologic_life_scan(int phase);
API void biome_life_scan(int x0, int y0);
API int daisy_for_tile(int x, int y);
API void daisy_critters(int x, int y);
/* events.c */
API void start_event(int x, int y, int type);
API void apply_event(int x, int y, int type);
API void spawn_tidal_waves(int x, int y, int chance);
API void start_earthquake(int x, int y, int dir);
API void do_events(void);
/* civ.c */
API void init_civ(int cls);
API void place_city(int x, int y, int tech);
API void trigger_exodus(void);
API void civ_economy(void);
API void civ_step(int x, int y);
API int civ_spread(int x, int y, int city);
API int city_site_ok(int x, int y, int tech);
API int city_adjust(int x, int y);
/* ages.c */
API void sim_hints(void);
API void check_terraform_done(void);
API void age_geologic(void);
API void age_evolution(void);
API void age_civilization(void);
API void age_technology(void);
API void age_daisyworld(void);
API void sim_step(void);        /* DoGAIASim: one simulation step */
API void sim_timer_tick(void);  /* one pass of the original timer: step + energy + events */
/* player.c */
enum { TOOL_OK = 0, TOOL_NO_ENERGY, TOOL_WRONG_AGE, TOOL_NO_MONOLITH, TOOL_NOT_IN_OCEAN, TOOL_NO_EFFECT };
API int spend(int cost);
API void raise_land(int x, int y);
API void lower_land(int x, int y);
API int item_cost(int item);
API int place_item(int item, int x, int y);
API int shape_land(int x, int y, int up);
API int paint_biome(int x, int y, int b);
API int trigger_event(int x, int y, int type, int dir);
API int move_item(int x, int y, int nx, int ny);
API void extinguish_class(int c);
API int move_slider(int i, int v);
/* newgame.c */
API void new_planet(uint16_t classes, int sapient, int gas_set, int terrain, int sea_mode, int fossil, int atomic,
                    int life, int biomes, int magma, int cities);
API void load_scenario_map(void);
API void load_earth_magma(void);
API void place_earth_cities(void);
API void begin_geologic_game(void);
API void begin_evolution_game(void);
API void begin_civilization_game(void);
API void begin_technology_game(void);
API void to_evolution_age(int x, int y);
API void to_civilization_age(int x, int y);
API void to_technology_age(int x, int y);
API void back_to_geologic_age(void);
API void new_game(int scenario, int age, int level);
#endif
