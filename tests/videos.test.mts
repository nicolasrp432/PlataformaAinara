import test from "node:test"
import assert from "node:assert/strict"
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs"
import { TOOL_VIDEOS, VSL, ownVideo, videoFiles } from "../lib/videos.ts"
import { lessonVideoSchema } from "../lib/validations/content.ts"

const root = new URL("../", import.meta.url)
const seconds = (stamp: string) => stamp.split(":").reduce((total, part) => total * 60 + Number(part), 0)

test("Ningún vídeo está en public/: ahí Next.js lo serviría sin comprobar el acceso", () => {
  assert.deepEqual(readdirSync(new URL("public/videos/", root)).filter((name) => !/\.(vtt|webp)$/.test(name)), [])
})

test("Cada vídeo del catálogo tiene portada y subtítulos dentro de su duración", () => {
  for (const { id, seconds: length } of [VSL, ...TOOL_VIDEOS, { id: "conocerte-1", seconds: 330 }, { id: "emocional-1", seconds: 427 }]) {
    const files = videoFiles(id)
    for (const path of [files.captions, files.poster]) {
      const file = new URL("public" + path, root)
      assert(existsSync(file) && statSync(file).size > 0, path)
    }
    const cues = [...readFileSync(new URL("public" + files.captions, root), "utf8").matchAll(/^([\d:.]+) --> ([\d:.]+)$/gm)]
      .map(([, from, to]) => [seconds(from), seconds(to)])
    assert(cues.length > 10, id)
    cues.forEach(([from, to], index) => {
      assert(to > from, `${id}: subtítulo ${index} vacío`)
      assert(!index || from >= cues[index - 1][1], `${id}: subtítulos ${index - 1} y ${index} se pisan`)
    })
    // El último subtítulo cae cerca del final: el vídeo no se ha cortado.
    assert(cues.at(-1)![1] <= length + 1 && cues.at(-1)![1] > length - 9, id)
  }
})

test("Los explicativos citan fuentes seguras y los capítulos del VSL avanzan", () => {
  for (const video of TOOL_VIDEOS) {
    assert(video.sources.length > 0, video.id)
    for (const { url } of video.sources) assert.equal(new URL(url).protocol, "https:")
  }
  const chapters = JSON.parse(readFileSync(new URL("app/_landing/vsl-chapters.json", root), "utf8"))
  assert.equal(chapters[0].start, 0)
  chapters.forEach((c: { start: number }, i: number) => assert(!i || c.start > chapters[i - 1].start))
  assert(chapters.at(-1).start < VSL.seconds)
})

test("Una clase admite vídeos propios o URL http, y nada más", () => {
  assert.equal(ownVideo("/videos/conocerte-1.mp4")?.captions, "/videos/conocerte-1.vtt")
  assert.equal(ownVideo("https://otro.example/videos/x.mp4"), null)
  for (const ok of ["/videos/conocerte-1.mp4", "https://youtu.be/abc"]) assert(lessonVideoSchema.safeParse(ok).success, ok)
  for (const bad of ["/videos/../secreto.mp4", "//otro.example/a.mp4", "javascript:alert(1)", "clase"]) assert(!lessonVideoSchema.safeParse(bad).success, bad)
})
