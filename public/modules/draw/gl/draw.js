import {
    vertex_shader_source,
    fragment_shader_source,
    get_attribute_locations,
    get_attribute_strides,
    get_uniform_locations
} from "./shader.js";

import {
    create_shader,
    create_program,
    create_vbo,
    create_ibo,
    create_texture,
    set_attribute
} from "./gl_functions.js";

import { draw_chunks } from "./chunks.js";

import { Mat4 } from "./matrix.js";

/** @type {HTMLCanvasElement} */
export const gl_canvas = document.getElementById("gl_canvas");
/** @type {WebGLRenderingContext | null} */
export const gl = gl_canvas.getContext("webgl");
if (gl === null) {
    throw new Error("cannot get webgl rendering context.");
}

gl.enable(gl.DEPTH_TEST);
gl.enable(gl.CULL_FACE);
gl.frontFace(gl.CCW);
gl.clearColor(0.5, 0.5, 1.0, 1.0);
gl.clearDepth(1.0);

function resize_gl_canvas(gl) {
    gl_canvas.width = window.innerWidth;
    gl_canvas.height = window.innerHeight;
    gl.viewport(0, 0, gl_canvas.width, gl_canvas.height);
}

window.addEventListener("resize", () => {
    setTimeout(() => {
        resize_gl_canvas(gl);
    }, 10);
});
resize_gl_canvas(gl);

const vertex_shader = create_shader(gl, vertex_shader_source, "vertex");
const fragment_shader = create_shader(gl, fragment_shader_source, "fragment");
if (vertex_shader === null || fragment_shader === null) {
    throw new Error("cannot create shader");
}

const program = create_program(gl, vertex_shader, fragment_shader);
if (program === null) {
    throw new Error("create_program");
}

gl.useProgram(program);

/** @type {Record<string, number>} */
const attribute_locations = get_attribute_locations(gl, program);
/** @type {Record<string, number>} */
const attribute_strides = get_attribute_strides();

/** @type {Record<string, number>} */
const uniform_locations = get_uniform_locations(gl, program);

const block_texture = await create_texture(gl, "../images/block_texture.png");
const player_texture = await create_texture(gl, "../images/player_texture.png");
if (block_texture === null || player_texture === null) {
    throw new Error("cannot create texture");
}
gl.activeTexture(gl.TEXTURE0);
gl.uniform1i(uniform_locations["texture"], 0);


const FOV = 80;
const rot = { x: 0, y: 0, z: 0 };

export function set_FOV(f) {
    FOV = f;
}

export function set_rot(x, y, z) {
    rot.x = x; rot.y = y; rot.z = z;
}

export function get_rot() {
    return structuredClone(rot);
}

export function gl_draw(pos, chunks, players, id, animation_time) {
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
}
