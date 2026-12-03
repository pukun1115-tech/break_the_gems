import { set_attribute } from "./gl_functions.js";
import { Mat4 } from "./matrix.js";

/** @import { Chunk } from "../../chunk.js" */

const m_matrix = Mat4.identity(Mat4.create());
const mvp_matrix = Mat4.identity(Mat4.create());

/**
 * @param {WebGLRenderingContext} gl
 * @param {Record<string, number>} attribute_locations
 * @param {Record<string, number>} attribute_strides
 * @param {Record<string, number>} uniform_locations
 * @param {WebGLTexture} block_texture
 * @param {Float32Array} v_matrix
 * @param {Float32Array} p_matrix
 * @param {Map<string, Chunk>} chunks
 */
export function draw_chunks(
    gl,
    attribute_locations,
    attribute_strides,
    uniform_locations,
    block_texture,
    v_matrix,
    p_matrix,
    chunks
) {
    gl.bindTexture(gl.TEXTURE_2D, block_texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);

    Mat4.identity(m_matrix);
    Mat4.multiply(mvp_matrix, p_matrix, v_matrix);
    Mat4.multiply(mvp_matrix, mvp_matrix, m_matrix);
    gl.uniformMatrix4fv(uniform_locations["mvp_matrix"], false, mvp_matrix);
    
    for (const c of chunks.values()) {
        set_attribute(gl, {
            "position": c.position_vbo,
            "color": c.color_vbo,
            "texture_coord": c.texture_coord_vbo,
            "stage": c.stage_vbo
        }, attribute_locations, attribute_strides);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, c.ibo);

        gl.drawElements(gl.TRIANGLES, c.index_count, gl.UNSIGNED_SHORT, 0);
    }
}
