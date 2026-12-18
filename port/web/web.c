/* Glue between the simulation core and JavaScript (used by the touch prototype). */
#include "../sim/sim.h"
#define X(n) __attribute__((export_name(n)))
__attribute__((import_module("js"), import_name("msg"))) void js_msg(int k, int a, int b, int c);
__attribute__((import_module("js"), import_name("res"))) int js_res(int type, int id);
__attribute__((import_module("js"), import_name("ressize"))) int js_ressize(int type, int id);
static uint8_t heap[80 * 1024];
static const uint8_t *res(int t, int id, int *size) { *size = js_ressize(t, id); return *size ? heap + js_res(t, id) : 0; }
X("heap") uint8_t *web_heap(void) { return heap; }
X("fields") const Field *web_fields(void) { return sim_fields; }
X("field_count") int web_field_count(void) { return sim_field_count; }
X("planet") Planet *web_planet(void) { return &P; }
X("tables") Tables *web_tables(void) { return &T; }
X("init") void web_init(void) { sim_msg = js_msg; sim_res = res; }
