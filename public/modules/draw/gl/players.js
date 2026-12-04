//@ts-check

import { set_attribute } from "./gl_functions.js";
import { Mat4 } from "./matrix.js";
import { deg2rad } from "../../rotation.js";
import { cube_mesh_index_count } from "./cube_mesh.js";

import { PLAYER_CROUCH_ANGLE } from "../../config.js";
import {
    PLAYER_MESH_HEAD_X,
    PLAYER_MESH_HEAD_Y,
    PLAYER_MESH_HEAD_Z,

    PLAYER_MESH_BODY_X,
    PLAYER_MESH_BODY_Y,
    PLAYER_MESH_BODY_Z,

    PLAYER_MESH_ARM_X,
    PLAYER_MESH_ARM_Y,
    PLAYER_MESH_ARM_Z,

    PLAYER_MESH_LEG_X,
    PLAYER_MESH_LEG_Y,
    PLAYER_MESH_LEG_Z
} from "./player_mesh.js";

/** @import { Vec3, ID } from "../../types.js" */

/**
 * @param {ID} id
 * @param {Map<id, { walking: number | -1, hit: number | -1}>} animation_time
 * @returns {{ left: number, right: number }}
 */
function get_arm_angles(id, animation_time) {
    const walk_start_time = animation_time.get(id)?.walking ?? -1;
    const hit_start_time = animation_time.get(id)?.hit ?? -1;
    if (walk_start_time === -1 && hit_start_time === -1) {
        return {
            left: 0,
            right: 0
        };
    }

    const walk_arm_speed = 2;
    const hit_arm_speed = 4;
    const walk_max_angle = deg2rad(30);
    const hit_max_angle = deg2rad(45);

    let angle = {
        left: 0,
        right: 0
    };

    if (walk_start_time !== -1) {
        const walk_a = performance.now() - walk_start_time;
        const walk_angle = Math.sin((Math.PI * 2 * (walk_arm_speed / 1000)) * walk_a) * walk_max_angle;
        if (hit_start_time === -1) {
            angle.right -= walk_angle;
        }
        angle.left += walk_angle;
    }
    if (hit_start_time !== -1) {
        const hit_a = performance.now() - hit_start_time;
        const hit_angle = (Math.sin((Math.PI * 2 * (hit_arm_speed / 1000)) * hit_a) + 1) * 0.5 * hit_max_angle;
        angle.right -= hit_angle;
    }

    return angle;
}

/**
 * @param {ID} id
 * @param {Map<id, { walking: number | -1, hit: number | -1}>} animation_time
 * @returns {{ left: number, right: number }}
 */
function get_leg_angles(id, animation_time) {
    const start_time = animation_time.get(id)?.walking ?? -1;
    if (start_time === -1) {
        return {
            left: 0,
            right: 0
        };
    }

    const speed = 2;
    const max_angle = deg2rad(60);

    const a = performance.now() - start_time;

    const angle = Math.sin((Math.PI * 2 * speed / 1000) * a) * max_angle;

    return {
        left: angle,
        right: -angle
    };
}

const m_matrix = Mat4.identity(Mat4.create());
const mvp_matrix = Mat4.identity(Mat4.create());

/**
 * @param {WebGLRenderingContext} gl
 * @param {Record<string, number>} attribute_locations
 * @param {Record<string, number>} attribute_strides
 * @param {Record<string, number>} uniform_locations
 * @param {WebGLTexture} player_texture
 * @param {Record<string, WebGLBuffer>} webgl_buffer_objects
 * @param {Float32Array} v_matrix
 * @param {Float32Array} p_matrix
 * @param {Array<{ id: ID, pos: Vec3, rot: Vec3, team: "red" | "blue", dead: boolean, crouch: boolean}>} players
 * @param {ID} id
 * @param {Map<id, { walking: number | -1, hit: number | -1}>} animation_time
 */
export function draw_players(
    gl,
    attribute_locations,
    attribute_strides,
    uniform_locations,
    player_texture,
    webgl_buffer_objects,
    v_matrix,
    p_matrix,
    players,
    id,
    animation_time
) {
    const {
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
    } = webgl_buffer_objects;

    gl.bindTexture(gl.TEXTURE_2D, player_texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);

    set_attribute(gl, {
        "position": cube_position_vbo,
        "color": cube_color_vbo_white,
        "stage": cube_stage_vbo_8
    }, attribute_locations, attribute_strides);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, cube_ibo);

    for (const p of players) {
        if (p.id === id || p.dead) {
            continue;
        }

        //head
        set_attribute(gl, {
            "texture_coord": player_head_texture_coord_vbo
        }, attribute_locations, attribute_strides);

        Mat4.identity(m_matrix);
        Mat4.translate(m_matrix, m_matrix, p.pos.x, p.pos.y + PLAYER_MESH_LEG_Y, p.pos.z);
        Mat4.rotateY(m_matrix, m_matrix, deg2rad(p.rot.y));
        if (p.crouch) {
            Mat4.rotateX(m_matrix, m_matrix, deg2rad(PLAYER_CROUCH_ANGLE));
            Mat4.translate(m_matrix, m_matrix, 0, PLAYER_MESH_BODY_Y, 0);
            Mat4.rotateX(m_matrix, m_matrix, deg2rad(-PLAYER_CROUCH_ANGLE));
        } else {
            Mat4.translate(m_matrix, m_matrix, 0, PLAYER_MESH_BODY_Y, 0);
        }

        Mat4.rotateX(m_matrix, m_matrix, deg2rad(p.rot.x));
        Mat4.translate(m_matrix, m_matrix, 0, PLAYER_MESH_HEAD_Y / 2, 0);

        Mat4.scale(m_matrix, m_matrix, PLAYER_MESH_HEAD_X, PLAYER_MESH_HEAD_Y, PLAYER_MESH_HEAD_Z);

        Mat4.multiply(mvp_matrix, p_matrix, v_matrix);
        Mat4.multiply(mvp_matrix, mvp_matrix, m_matrix);

        gl.uniformMatrix4fv(uniform_locations["mvp_matrix"], false, mvp_matrix);
        gl.drawElements(gl.TRIANGLES, cube_mesh_index_count, gl.UNSIGNED_SHORT, 0);


        //body
        set_attribute(gl, {
            "texture_coord": (p.team === "red" ? player_body_texture_coord_red_vbo : player_body_texture_coord_blue_vbo)
        }, attribute_locations, attribute_strides);

        Mat4.identity(m_matrix);
        Mat4.translate(m_matrix, m_matrix, p.pos.x, p.pos.y + PLAYER_MESH_LEG_Y, p.pos.z);
        Mat4.rotateY(m_matrix, m_matrix, deg2rad(p.rot.y));
        if (p.crouch) {
            Mat4.rotateX(m_matrix, m_matrix, deg2rad(PLAYER_CROUCH_ANGLE));
            Mat4.translate(m_matrix, m_matrix, 0, PLAYER_MESH_BODY_Y / 2, 0);
        } else {
            Mat4.translate(m_matrix, m_matrix, 0, PLAYER_MESH_BODY_Y / 2, 0);
        }

        Mat4.scale(m_matrix, m_matrix, PLAYER_MESH_BODY_X, PLAYER_MESH_BODY_Y, PLAYER_MESH_BODY_Z);

        Mat4.multiply(mvp_matrix, p_matrix, v_matrix);
        Mat4.multiply(mvp_matrix, mvp_matrix, m_matrix);

        gl.uniformMatrix4fv(uniform_locations["mvp_matrix"], false, mvp_matrix);
        gl.drawElements(gl.TRIANGLES, cube_mesh_index_count, gl.UNSIGNED_SHORT, 0);


        //arm
        set_attribute(gl, {
            "texture_coord": (p.team === "red" ? player_arm_texture_coord_red_vbo : player_arm_texture_coord_blue_vbo)
        }, attribute_locations, attribute_strides);
        const arm_x_angle = get_arm_angles(p.id, animation_time);

        //right
        Mat4.identity(m_matrix);
        Mat4.translate(m_matrix, m_matrix, p.pos.x, p.pos.y + PLAYER_MESH_LEG_Y, p.pos.z);
        Mat4.rotateY(m_matrix, m_matrix, deg2rad(p.rot.y));
        if (p.crouch) {
            Mat4.rotateX(m_matrix, m_matrix, deg2rad(PLAYER_CROUCH_ANGLE));
            Mat4.translate(m_matrix, m_matrix, -PLAYER_MESH_LEG_X - PLAYER_MESH_ARM_X / 2, PLAYER_MESH_BODY_Y, 0);
            Mat4.rotateX(m_matrix, m_matrix, deg2rad(-PLAYER_CROUCH_ANGLE));
        } else {
            Mat4.translate(m_matrix, m_matrix, -PLAYER_MESH_LEG_X - PLAYER_MESH_ARM_X / 2, PLAYER_MESH_BODY_Y, 0);
        }
        Mat4.rotateX(m_matrix, m_matrix, arm_x_angle.right);
        Mat4.translate(m_matrix, m_matrix, 0, -PLAYER_MESH_ARM_Y / 2, 0);

        Mat4.scale(m_matrix, m_matrix, PLAYER_MESH_ARM_X, PLAYER_MESH_ARM_Y, PLAYER_MESH_ARM_Z);

        Mat4.multiply(mvp_matrix, p_matrix, v_matrix);
        Mat4.multiply(mvp_matrix, mvp_matrix, m_matrix);

        gl.uniformMatrix4fv(uniform_locations["mvp_matrix"], false, mvp_matrix);
        gl.drawElements(gl.TRIANGLES, cube_mesh_index_count, gl.UNSIGNED_SHORT, 0);

        //left
        Mat4.identity(m_matrix);
        Mat4.translate(m_matrix, m_matrix, p.pos.x, p.pos.y + PLAYER_MESH_LEG_Y, p.pos.z);
        Mat4.rotateY(m_matrix, m_matrix, deg2rad(p.rot.y));
        if (p.crouch) {
            Mat4.rotateX(m_matrix, m_matrix, deg2rad(PLAYER_CROUCH_ANGLE));
            Mat4.translate(m_matrix, m_matrix, +PLAYER_MESH_LEG_X + PLAYER_MESH_ARM_X / 2, PLAYER_MESH_BODY_Y, 0);
            Mat4.rotateX(m_matrix, m_matrix, deg2rad(-PLAYER_CROUCH_ANGLE));
        } else {
            Mat4.translate(m_matrix, m_matrix, +PLAYER_MESH_LEG_X + PLAYER_MESH_ARM_X / 2, PLAYER_MESH_BODY_Y, 0);
        }
        Mat4.rotateX(m_matrix, m_matrix, arm_x_angle.left);
        Mat4.translate(m_matrix, m_matrix, 0, -PLAYER_MESH_ARM_Y / 2, 0);

        Mat4.scale(m_matrix, m_matrix, PLAYER_MESH_ARM_X, PLAYER_MESH_ARM_Y, PLAYER_MESH_ARM_Z);

        Mat4.multiply(mvp_matrix, p_matrix, v_matrix);
        Mat4.multiply(mvp_matrix, mvp_matrix, m_matrix);

        gl.uniformMatrix4fv(uniform_locations["mvp_matrix"], false, mvp_matrix);
        gl.drawElements(gl.TRIANGLES, cube_mesh_index_count, gl.UNSIGNED_SHORT, 0);


        //leg
        set_attribute(gl, {
            "texture_coord": (p.team === "red" ? player_leg_texture_coord_red_vbo : player_leg_texture_coord_blue_vbo)
        }, attribute_locations, attribute_strides);
        const leg_x_angle = get_leg_angles(p.id, animation_time);

        //left
        Mat4.identity(m_matrix);
        Mat4.translate(m_matrix, m_matrix, p.pos.x, p.pos.y + PLAYER_MESH_LEG_Y, p.pos.z);

        Mat4.rotateY(m_matrix, m_matrix, deg2rad(p.rot.y));
        Mat4.translate(m_matrix, m_matrix, -PLAYER_MESH_LEG_X / 2, 0, 0);
        Mat4.rotateX(m_matrix, m_matrix, leg_x_angle.left);
        Mat4.translate(m_matrix, m_matrix, 0, -PLAYER_MESH_LEG_Y / 2, 0);

        Mat4.scale(m_matrix, m_matrix, PLAYER_MESH_LEG_X, PLAYER_MESH_LEG_Y, PLAYER_MESH_LEG_Z);

        Mat4.multiply(mvp_matrix, p_matrix, v_matrix);
        Mat4.multiply(mvp_matrix, mvp_matrix, m_matrix);

        gl.uniformMatrix4fv(uniform_locations["mvp_matrix"], false, mvp_matrix);
        gl.drawElements(gl.TRIANGLES, cube_mesh_index_count, gl.UNSIGNED_SHORT, 0);

        //right
        Mat4.identity(m_matrix);
        Mat4.translate(m_matrix, m_matrix, p.pos.x, p.pos.y + PLAYER_MESH_LEG_Y, p.pos.z);

        Mat4.rotateY(m_matrix, m_matrix, deg2rad(p.rot.y));
        Mat4.translate(m_matrix, m_matrix, PLAYER_MESH_LEG_X / 2, 0, 0);
        Mat4.rotateX(m_matrix, m_matrix, leg_x_angle.right);
        Mat4.translate(m_matrix, m_matrix, 0, -PLAYER_MESH_LEG_Y / 2, 0);

        Mat4.scale(m_matrix, m_matrix, PLAYER_MESH_LEG_X, PLAYER_MESH_LEG_Y, PLAYER_MESH_LEG_Z);

        Mat4.multiply(mvp_matrix, p_matrix, v_matrix);
        Mat4.multiply(mvp_matrix, mvp_matrix, m_matrix);

        gl.uniformMatrix4fv(uniform_locations["mvp_matrix"], false, mvp_matrix);
        gl.drawElements(gl.TRIANGLES, cube_mesh_index_count, gl.UNSIGNED_SHORT, 0);
    }
}
