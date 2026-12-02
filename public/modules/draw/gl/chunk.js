/** @import { Chunk } from "../../chunk.js" */

/**
 * @param {WebGLRenderingContext} gl
 * @param {WebGLTexture} block_texture
 * @param {Map<string, Chunk>} chunks
 */
function draw_chunks(gl, block_texture, chunks) {
    gl.bindTexture(gl.TEXTURE_2D, block_texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    for (const c of chunks.values()) {
        set_attribute(gl, {
            "position": c.position_vbo,
            "color": c.color_vbo,
            "texture_coord": c.texture_coord_vbo,
            "stage": c.stage_vbo
        }, attribute_locations, attribute_strides);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, c.ibo);

        Mat4.multiply(mvp_matrix, p_matrix, v_matrix);
        Mat4.multiply(mvp_matrix, mvp_matrix, m_matrix);
        gl.uniformMatrix4fv(uniform_locations["mvp_matrix"], false, mvp_matrix);

        gl.drawElements(gl.TRIANGLES, c.index_count, gl.UNSIGNED_SHORT, 0);
    }
}
