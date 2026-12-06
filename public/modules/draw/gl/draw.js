//@ts-check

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
} from "./gl_functions.js";
import { Mat4 } from "./matrix.js";
import { deg2rad, rotate_vector_XYZ } from "../../rotation.js";

import {
    cube_mesh_index,
    cube_mesh_position
} from "./cube_mesh.js";
import {
    player_head_texture_coord,

    player_body_texture_coord_red,
    player_body_texture_coord_blue,

    player_arm_texture_coord_red,
    player_arm_texture_coord_blue,

    player_leg_texture_coord_red,
    player_leg_texture_coord_blue
} from "./player_mesh.js";
import {
    PLAYER_EYE_Y,
    PLAYER_EYE_Y_CROUCH,
    bomb_texture_coord
} from "../../config.js";
import { draw_chunks } from "./chunks.js";
import { draw_players } from "./players.js";
import { draw_bombs } from "./bombs.js";

/** @import { Vec3, ID } from "../../types.js" */
/** @import { Chunk } from "../../chunk.js" */

export const gl_canvas = /** @type {HTMLCanvasElement} */(document.getElementById("gl_canvas"));
export const gl = /** @type {WebGLRenderingContext} */ (gl_canvas.getContext("webgl"));
if (gl === null) {
    throw new Error("cannot get webgl rendering context.");
}

gl.enable(gl.DEPTH_TEST);
gl.enable(gl.CULL_FACE);
gl.frontFace(gl.CCW);
gl.clearColor(0.5, 0.5, 1.0, 1.0);
gl.clearDepth(1.0);

/**
 * @param {WebGLRenderingContext} gl
 */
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

const block_texture = /** @type {WebGLTexture} */ (await create_texture(gl, "../images/block_texture.png"));
const player_texture = /** @type {WebGLTexture} */ (await create_texture(gl, "../images/player_texture.png"));
if (block_texture === null || player_texture === null) {
    throw new Error("cannot create texture");
}
gl.activeTexture(gl.TEXTURE0);
gl.uniform1i(uniform_locations["texture"], 0);

const cube_ibo = create_ibo(gl, cube_mesh_index);
const cube_position_vbo = create_vbo(gl, cube_mesh_position);
const cube_color_vbo_white = create_vbo(gl, new Float32Array(96).fill(1.0));
const cube_stage_vbo_4 = create_vbo(gl, new Float32Array(24).fill(4.0));
const cube_stage_vbo_8 = create_vbo(gl, new Float32Array(24).fill(8.0));

const player_head_texture_coord_vbo = create_vbo(gl, player_head_texture_coord);

const player_body_texture_coord_red_vbo = create_vbo(gl, player_body_texture_coord_red);
const player_body_texture_coord_blue_vbo = create_vbo(gl, player_body_texture_coord_blue);

const player_arm_texture_coord_red_vbo = create_vbo(gl, player_arm_texture_coord_red);
const player_arm_texture_coord_blue_vbo = create_vbo(gl, player_arm_texture_coord_blue);

const player_leg_texture_coord_red_vbo = create_vbo(gl, player_leg_texture_coord_red);
const player_leg_texture_coord_blue_vbo = create_vbo(gl, player_leg_texture_coord_blue);

const bomb_texture_coord_vbo = create_vbo(gl, bomb_texture_coord);
//----------------------------------------------\\

let FOV = 80;
const rot = { x: 0, y: 0, z: 0 };

/**
 * @param {number} f
 */
export function set_FOV(f) {
    FOV = Math.max(2, Math.min(165, f));
}

/**
 * @returns {number}
 */
export function get_FOV() {
    return FOV;
}

/**
 * @param {number} x
 * @param {number} y
 * @param {number} z
 */
export function set_rot(x, y, z) {
    rot.x = x; rot.y = y; rot.z = z;
}

export function get_rot() {
    return structuredClone(rot);
}

const v_matrix = Mat4.identity(Mat4.create());
const p_matrix = Mat4.identity(Mat4.create());

/**
 * @param {Vec3} pos
 * @param {Map<string, Chunk>} chunks
 * @param {Array<{ id: ID, pos: Vec3, rot: Vec3, team: "red" | "blue", dead: boolean, crouch: boolean}>} players
 * @param {ID} id
 * @param {Map<id, { walking: number | -1, hit: number | -1}>} animation_time
 * @param {Array<{ pos: Vec3 }>} bombs
 */
export function gl_draw(
    pos,
    chunks,
    players,
    id,
    animation_time,
    bombs
) {
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    Mat4.identity(v_matrix);
    Mat4.identity(p_matrix);

    const center = rotate_vector_XYZ(
        { x: 0, y: 0, z: 1 },
        { x: deg2rad(rot.x), y: deg2rad(rot.y), z: deg2rad(rot.z) }
    );
    const up = rotate_vector_XYZ(
        { x: 0, y: 1, z: 0 },
        { x: deg2rad(rot.x), y: deg2rad(rot.y), z: deg2rad(rot.z) }
    );
    const eye_y = (players.find((p) => {
        return (p.id === id);
    })?.crouch ? PLAYER_EYE_Y_CROUCH : PLAYER_EYE_Y);

    Mat4.lookAt(
        v_matrix,
        [pos.x, pos.y + eye_y, pos.z],
        [pos.x + center.x, pos.y + eye_y + center.y, pos.z + center.z],
        [up.x, up.y, up.z]
    );

    Mat4.perspective(
        p_matrix,
        deg2rad(FOV),
        gl_canvas.width / gl_canvas.height,
        0.01,
        256
    );

    draw_chunks(
        gl,
        attribute_locations,
        attribute_strides,
        uniform_locations,
        block_texture,
        v_matrix,
        p_matrix,
        chunks
    );

    draw_players(
        gl,
        attribute_locations,
        attribute_strides,
        uniform_locations,
        player_texture,
        {
            cube_ibo,
            cube_position_vbo,
            cube_color_vbo_white,
            cube_stage_vbo_8,
            player_head_texture_coord_vbo,
            player_body_texture_coord_red_vbo,
            player_body_texture_coord_blue_vbo,
            player_arm_texture_coord_red_vbo,
            player_arm_texture_coord_blue_vbo,
            player_leg_texture_coord_red_vbo,
            player_leg_texture_coord_blue_vbo,
        },
        v_matrix,
        p_matrix,
        players,
        id,
        animation_time
    );

    draw_bombs(
        gl,
        attribute_locations,
        attribute_strides,
        uniform_locations,
        block_texture,
        {
            cube_ibo,
            cube_position_vbo,
            cube_color_vbo_white,
            cube_stage_vbo_4,
            cube_stage_vbo_8,
            bomb_texture_coord_vbo
        },
        v_matrix,
        p_matrix,
        bombs
    );
}
