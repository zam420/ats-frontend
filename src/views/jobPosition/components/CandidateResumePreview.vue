<template>
  <section class="resume-preview">
    <h2>{{ $t('candidatePipeline.resumePreview') }}</h2>
    <p v-if="state === 'loading'" role="status">{{ $t('candidatePipeline.resumePreviewLoading') }}</p>
    <div v-else-if="state === 'error'" role="alert">
      <p>{{ $t('candidatePipeline.resumePreviewError') }}</p>
      <el-button @click="load">{{ $t('candidatePipeline.resumePreviewRetry') }}</el-button>
    </div>
    <div v-if="extension === 'pdf'" v-show="state === 'ready'" ref="pdfContainer" class="pdf-preview"
      :aria-label="$t('candidatePipeline.resumePreview')"></div>
    <template v-if="state === 'ready' && extension !== 'pdf'">
      <p class="preview-note">{{ $t('candidatePipeline.resumePreviewWord') }}</p>
      <iframe class="word-preview" sandbox="" :srcdoc="wordDocument" :title="$t('candidatePipeline.resumePreview')"></iframe>
    </template>
  </section>
</template>

<script setup lang="ts">
import createDOMPurify from 'dompurify'
import { getCandidateResumeDocPreview, getCandidateResumePreview } from '@/api/modules/candidatePipeline'
import { relativeColumnWidths } from '../docxTableWidths'

const cMaps = import.meta.glob('/node_modules/pdfjs-dist/cmaps/*.bcmap', { eager: true, as: 'url' })
const standardFonts = import.meta.glob('/node_modules/pdfjs-dist/standard_fonts/*.{pfb,ttf}', { eager: true, as: 'url' })

const readPdfResource = async (resources: Record<string, string>, name: string) => {
  const url = resources[Object.keys(resources).find(path => path.endsWith(`/${name}`)) || '']
  if (!url) throw new Error(`Missing PDF resource: ${name}`)
  const response = await fetch(url)
  if (!response.ok) throw new Error(`Could not load PDF resource: ${name}`)
  return new Uint8Array(await response.arrayBuffer())
}

const props = defineProps<{ candidateId: string; filename: string }>()
const extension = computed(() => props.filename.split('.').pop()?.toLowerCase())
const state = ref<'loading' | 'ready' | 'error'>('loading')
const pdfContainer = ref<HTMLElement>()
const wordDocument = ref('')
let version = 0

const purifier = createDOMPurify(window)
purifier.addHook('uponSanitizeAttribute', (_node, data) => {
  if (data.attrName === 'src' || data.attrName === 'href' || data.attrName === 'xlink:href') {
    data.keepAttr = data.attrName === 'src' && /^data:image\/(?:png|jpeg|gif|bmp|webp);base64,/i.test(data.attrValue)
  }
})

const isolatedWordDocument = (html: string, isDocx = false) => {
  const safe = purifier.sanitize(html, {
    WHOLE_DOCUMENT: true,
    ADD_TAGS: ['style'],
    FORBID_TAGS: ['base', 'embed', 'form', 'iframe', 'link', 'meta', 'object', 'script'],
    ALLOW_DATA_ATTR: false
  })
  const policy = `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'; font-src data:; form-action 'none'; base-uri 'none'">`
  const layout = isDocx ? `
    .docx-wrapper { padding: 0 !important; }
    section.docx { max-width: 100%; overflow: visible !important; }
    section.docx table { max-width: 100%; }
    section.docx span { overflow-wrap: anywhere; }
    section.docx table.preview-relative-widths { table-layout: fixed !important; }
    section.docx table.preview-relative-widths > :is(thead, tbody, tfoot) > tr > :is(td, th),
    section.docx table.preview-relative-widths > tr > :is(td, th) {
      width: auto !important;
      overflow-wrap: anywhere;
    }
  ` : ''
  return safe.replace('<head>', `<head>${policy}`)
    .replace('</head>', `<style>body { margin: 0; overflow-wrap: anywhere; } img { max-width: 100%; } ${layout}</style></head>`)
}

const clear = () => {
  pdfContainer.value?.replaceChildren()
  wordDocument.value = ''
}

const load = async () => {
  const current = ++version
  clear()
  state.value = 'loading'
  try {
    if (extension.value === 'doc') {
      const response = await getCandidateResumeDocPreview(props.candidateId)
      if (!response.success || typeof response.result !== 'string') throw new Error('Invalid DOC preview response')
      if (current !== version) return
      wordDocument.value = isolatedWordDocument(response.result)
    } else if (extension.value === 'pdf' || extension.value === 'docx') {
      const blob = await getCandidateResumePreview(props.candidateId)
      if (!(blob instanceof Blob) || blob.type !== 'application/octet-stream') throw new Error('Invalid resume response')
      if (extension.value === 'pdf') {
        const pdfjs = await import('pdfjs-dist/legacy/build/pdf.js')
        pdfjs.GlobalWorkerOptions.workerSrc = await import('pdfjs-dist/build/pdf.worker.entry')
        class CMapReaderFactory {
          async fetch({ name }: { name: string }) {
            return { cMapData: await readPdfResource(cMaps, `${name}.bcmap`), compressionType: pdfjs.CMapCompressionType.BINARY }
          }
        }
        class StandardFontDataFactory {
          async fetch({ filename }: { filename: string }) {
            return readPdfResource(standardFonts, filename)
          }
        }
        const task = pdfjs.getDocument({
          data: new Uint8Array(await blob.arrayBuffer()), isEvalSupported: false, useWorkerFetch: false,
          CMapReaderFactory, StandardFontDataFactory
        })
        try {
          const pdf = await task.promise
          await nextTick()
          for (let number = 1; number <= pdf.numPages; number++) {
            if (current !== version) return
            const page = await pdf.getPage(number)
            const original = page.getViewport({ scale: 1 })
            const scale = Math.min(1.5, 2048 / original.width, 2048 / original.height)
            const viewport = page.getViewport({ scale })
            const canvas = document.createElement('canvas')
            const context = canvas.getContext('2d')
            if (!context || !pdfContainer.value) throw new Error('Cannot render PDF preview')
            canvas.width = Math.ceil(viewport.width)
            canvas.height = Math.ceil(viewport.height)
            await page.render({ canvasContext: context, viewport }).promise
            if (current !== version) return
            pdfContainer.value.appendChild(canvas)
            page.cleanup()
          }
        } finally {
          await task.destroy()
        }
      } else {
        const docx = await import('docx-preview')
        const body = document.createElement('div')
        const styles = document.createElement('div')
        await docx.renderAsync(blob, body, styles, { useBase64URL: true, renderAltChunks: false })
        if (current !== version) return
        for (const table of Array.from(body.querySelectorAll('table'))) {
          const columns = Array.from(table.querySelectorAll<HTMLTableColElement>(':scope > colgroup > col'))
          const widths = relativeColumnWidths(columns.map(column => column.style.width))
          if (widths) {
            columns.forEach((column, index) => { column.style.width = widths[index] })
            table.classList.add('preview-relative-widths')
          }
        }
        wordDocument.value = isolatedWordDocument(`<html><head>${styles.innerHTML}</head><body>${body.innerHTML}</body></html>`, true)
      }
    } else {
      throw new Error('Unsupported resume format')
    }
    if (current === version) state.value = 'ready'
  } catch (error) {
    if (current === version) {
      console.error('Failed to preview resume', error)
      clear()
      state.value = 'error'
    }
  }
}

watch(() => [props.candidateId, props.filename], load, { immediate: true })
onBeforeUnmount(() => { version++; clear() })
</script>

<style lang="less" scoped>
.resume-preview { margin-top: 24px; }
.resume-preview h2 { font-size: 16px; }
.pdf-preview { max-height: 75vh; overflow: auto; background: var(--color-gray6); border: 1px solid var(--color-gray4); }
.pdf-preview :deep(canvas) { display: block; width: min(100%, 850px); height: auto; margin: 0 auto 12px; background: white; }
.preview-note { color: var(--color-gray); font-size: 12px; }
.word-preview { box-sizing: border-box; width: 100%; height: 75vh; min-height: 480px; border: 1px solid var(--color-gray4); background: white; }
</style>
