import { useEffect } from "react";
import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Link from "@tiptap/extension-link";

function prepareContent(value) {
  if (!value) return "";

  // Keep existing plain-text templates readable when they are first opened.
  if (!/<[a-z][\s\S]*>/i.test(value)) {
    const escaped = value
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/\n/g, "<br>");
    return `<p>${escaped}</p>`;
  }

  return value;
}

export default function RichTextEditor({
  value,
  onChange,
  editable = true,
}) {
  const editor = useEditor({
    extensions: [
      StarterKit,
      Link.configure({
        openOnClick: !editable,
        autolink: true,
        linkOnPaste: true,
        HTMLAttributes: {
          target: "_blank",
          rel: "noopener noreferrer",
          class: "text-blue-600 underline",
        },
      }),
    ],
    content: prepareContent(value),
    editable,
    editorProps: {
      attributes: {
        class:
          "min-h-40 p-3 outline-none text-sm leading-6 text-slate-700 [&_a]:text-blue-600 [&_a]:underline [&_ul]:list-disc [&_ul]:pl-6 [&_ol]:list-decimal [&_ol]:pl-6",
      },
    },
    onUpdate: ({ editor }) => {
      onChange?.(editor.getHTML());
    },
  });

  // Update the editor when another template is opened for editing.
  useEffect(() => {
    if (!editor) return;

    const nextContent = prepareContent(value);
    if (editor.getHTML() !== nextContent) {
      editor.commands.setContent(nextContent, { emitUpdate: false });
    }
  }, [editor, value]);

  useEffect(() => {
    if (editor) editor.setEditable(editable);
  }, [editor, editable]);

  if (!editor) return null;

  function addLink() {
    const selectedText = editor.state.doc.textBetween(
      editor.state.selection.from,
      editor.state.selection.to,
      " "
    );
    const enteredUrl = window.prompt(
      selectedText
        ? "Enter the website URL for the selected text:"
        : "Enter website URL:",
      "https://"
    );

    if (enteredUrl === null) return;

    const trimmedUrl = enteredUrl.trim();
    if (!trimmedUrl) {
      editor.chain().focus().extendMarkRange("link").unsetLink().run();
      return;
    }

    const urlToUse = /^https?:\/\//i.test(trimmedUrl)
      ? trimmedUrl
      : `https://${trimmedUrl}`;

    let parsedUrl;
    try {
      parsedUrl = new URL(urlToUse);
    } catch {
      window.alert("Please enter a valid website URL.");
      return;
    }

    if (!["http:", "https:"].includes(parsedUrl.protocol)) {
      window.alert("Only HTTP and HTTPS website links are supported.");
      return;
    }

    const safeUrl = parsedUrl.href;

    if (editor.state.selection.empty) {
      const escapedUrl = safeUrl
        .replace(/&/g, "&amp;")
        .replace(/"/g, "&quot;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;");
      editor
        .chain()
        .focus()
        .insertContent(`<a href="${escapedUrl}">${escapedUrl}</a>`)
        .run();
    } else {
      editor.chain().focus().extendMarkRange("link").setLink({ href: safeUrl }).run();
    }
  }

  return (
    <div className="overflow-hidden rounded-lg border border-gray-300 bg-white">
      {editable && (
        <div className="flex flex-wrap gap-2 border-b bg-gray-50 p-2">
          <button
            type="button"
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => editor.chain().focus().toggleBold().run()}
            className={`rounded px-3 py-1 text-sm hover:bg-gray-200 ${
              editor.isActive("bold") ? "bg-blue-100 text-blue-700" : ""
            }`}
            title="Bold"
          >
            <strong>B</strong>
          </button>

          <button
            type="button"
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => editor.chain().focus().toggleItalic().run()}
            className={`rounded px-3 py-1 text-sm hover:bg-gray-200 ${
              editor.isActive("italic") ? "bg-blue-100 text-blue-700" : ""
            }`}
            title="Italic"
          >
            <em>I</em>
          </button>

          <button
            type="button"
            onMouseDown={(event) => event.preventDefault()}
          onClick={() => {
  editor.chain().focus().toggleList("bulletList", "listItem").run();
}}
            className={`rounded px-3 py-1 text-sm hover:bg-gray-200 ${
              editor.isActive("bulletList") ? "bg-blue-100 text-blue-700" : ""
            }`}
          >
            • List
          </button>

          <button
            type="button"
            onMouseDown={(event) => event.preventDefault()}
           onClick={() => {
  editor.chain().focus().toggleList("orderedList", "listItem").run();
}}
            className={`rounded px-3 py-1 text-sm hover:bg-gray-200 ${
              editor.isActive("orderedList") ? "bg-blue-100 text-blue-700" : ""
            }`}
          >
            1. List
          </button>

          <button
            type="button"
            onMouseDown={(event) => event.preventDefault()}
            onClick={addLink}
            className={`rounded px-3 py-1 text-sm hover:bg-gray-200 ${
              editor.isActive("link") ? "bg-blue-100 text-blue-700" : ""
            }`}
          >
            🔗 Link
          </button>

          {editor.isActive("link") && (
            <button
              type="button"
              onMouseDown={(event) => event.preventDefault()}
              onClick={() =>
                editor.chain().focus().extendMarkRange("link").unsetLink().run()
              }
              className="rounded px-3 py-1 text-sm text-red-600 hover:bg-red-50"
            >
              Remove link
            </button>
          )}
        </div>
      )}

      <EditorContent editor={editor} />
    </div>
  );
}
