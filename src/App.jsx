
import { useEffect, useState, useRef } from "react";
import {
  Search,
  Plus,
  Copy,
  Pencil,
  Trash2,
  FileText,
  LogOut,
  Mail,
  X,
  Check,
  Loader2, ChevronDown, ChevronRight
} from "lucide-react";
import { supabase } from "./supabase";
import RichTextEditor from "./RichTextEditor";
import "./index.css";

function App() {
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [authError, setAuthError] = useState("");

  const [templates, setTemplates] = useState([]);
  const [loadingTemplates, setLoadingTemplates] = useState(false);
  const [search, setSearch] = useState("");
  const [selectedTemplate, setSelectedTemplate] = useState(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("Andere");
  const [body, setBody] = useState("");

  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const messageTimer = useRef(null);
const [expandedCategory, setExpandedCategory] = useState(null);

  useEffect(() => {
  return () => {
    if (messageTimer.current) {
      clearTimeout(messageTimer.current);
    }
  };
}, []);

  // Check login session
  useEffect(() => {
    let mounted = true;

    supabase.auth.getSession().then(({ data, error }) => {
      if (!mounted) return;

      if (error) setAuthError(error.message);
      setUser(data.session?.user ?? null);
      setAuthLoading(false);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  // Load templates from Supabase
  useEffect(() => {
    if (!user) {
      setTemplates([]);
      setSelectedTemplate(null);
      return;
    }

 



    

    async function loadTemplates() {
      setLoadingTemplates(true);

      const { data, error } = await supabase
        .from("templates")
        .select("*")
        .order("title", { ascending: true });

      if (error) {
        showMessage("Kon templates niet laden: " + error.message);
      } else {
        setTemplates(data || []);
        setSelectedTemplate((current) =>
          current
            ? data.find((item) => item.id === current.id) || null
            : null
        );
      }

      setLoadingTemplates(false);
    }

    loadTemplates();
  }, [user]);

  // Login
  async function handleLogin(e) {
    e.preventDefault();
    setAuthError("");
    setAuthLoading(true);

    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) setAuthError(error.message);
    setAuthLoading(false);
  }

  // Logout
  async function handleLogout() {
    await supabase.auth.signOut();
    setSelectedTemplate(null);
    setTemplates([]);
  }

  // Open add modal
  function openAddModal() {
    setEditingId(null);
    setTitle("");
    setCategory("Andere");
    setBody("");
    setModalOpen(true);
  }

  // Open edit modal
  function openEditModal(template) {
    setEditingId(template.id);
    setTitle(template.title);
    setCategory(template.category || "Andere");
    setBody(template.body);
    setModalOpen(true);
  }

  // Save new or edited template
  async function saveTemplate(e) {
    e.preventDefault();

    if (!title.trim() || !body.trim()) {
      showMessage("Voer een titel en template tekst in.");
      return;
    }

    setSaving(true);
    setMessage("");

    const templateData = {
      title: title.trim(),
      category: category.trim() || "Andere",
      body,
    };

    let result;

    if (editingId) {
      result = await supabase
        .from("templates")
        .update(templateData)
        .eq("id", editingId)
        .select()
        .single();
    } else {
      result = await supabase
        .from("templates")
        .insert({
          ...templateData,
          user_id: user.id,
        })
        .select()
        .single();
    }

    if (result.error) {
      showMessage("Kon template niet opslaan: " + result.error.message);
    } else {
      const savedTemplate = result.data;

      setTemplates((current) => {
        if (editingId) {
          return current.map((item) =>
            item.id === editingId ? savedTemplate : item
          );
        }
        return [...current, savedTemplate].sort((a, b) =>
          a.title.localeCompare(b.title)
        );
      });

      setSelectedTemplate(savedTemplate);
      setModalOpen(false);
      showMessage(editingId ? "Template bijgewerkt." : "Template toegevoegd.");
    }

    setSaving(false);
  }

  // Delete template
  async function deleteTemplate(template) {
    const confirmed = window.confirm(
      `Bent u zeker dat uw "${template.title}" wilt verwijderen?`
    );

    if (!confirmed) return;

    const { error } = await supabase
      .from("templates")
      .delete()
      .eq("id", template.id);

    if (error) {
      showMessage("Kon template niet verwijderen: " + error.message);
      return;
    }

    setTemplates((current) =>
      current.filter((item) => item.id !== template.id)
    );

    if (selectedTemplate?.id === template.id) {
      setSelectedTemplate(null);
    }

    showMessage("Template verwijderd.");
    
    
  }

  // Copy selected template with formatting and clickable links
  async function copyTemplate() {
    if (!selectedTemplate) return;

    const html = selectedTemplate.body || "";
    const textContent = new DOMParser()
      .parseFromString(html, "text/html")
      .body.textContent || "";

    try {
      if (navigator.clipboard?.write && window.ClipboardItem) {
        const clipboardItem = new ClipboardItem({
          "text/html": new Blob([html], { type: "text/html" }),
          "text/plain": new Blob([textContent], { type: "text/plain" }),
        });

        await navigator.clipboard.write([clipboardItem]);
      } else {
        await navigator.clipboard.writeText(textContent);
      }

      showMessage("Template gekopieerd met opmaak!");
    } catch {
      try {
        await navigator.clipboard.writeText(textContent);
        showMessage("Template gekopieerd als platte tekst. Rich copying is niet beschikbaar in deze browser.");
      } catch {
        showMessage("Kopiëren mislukt. Controleer uw browserrechten.");
      }
    }
  }

  const filteredTemplates = templates.filter((template) =>
    `${template.title} ${template.category}`
      .toLowerCase()
      .includes(search.toLowerCase())
  );

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <Loader2 className="animate-spin text-blue-600" size={32} />
      </div>
    );
  }

  // Login screen
  if (!user) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-5">
        <form
          onSubmit={handleLogin}
          className="bg-white w-full max-w-md rounded-2xl border shadow-sm p-8"
        >
          <div className="flex justify-center mb-5">
            <div >
               <img
              src="images/logo.jpg"
              alt="VELO.BE"
              className="h-10 w-auto object-contain rounded-lg"
            />
            </div>
          </div>

          <h1 className="text-2xl font-bold text-center">
           Velo Reply Manager
          </h1>
          <p className="text-sm text-slate-500 text-center mt-2 mb-7">
            Meld je aan om uw 'reply templates' te beheren.
          </p>

          <label className="block text-sm font-medium mb-2">
            Email
          </label>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Uw email adres"
            className="w-full border rounded-lg px-4 py-3 mb-4 outline-none focus:ring-2 focus:ring-blue-500"
          />

          <label className="block text-sm font-medium mb-2">
            Wachtwoord
          </label>
          <input
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Uw wachtwoord"
            className="w-full border rounded-lg px-4 py-3 mb-4 outline-none focus:ring-2 focus:ring-blue-500"
          />

          {authError && (
            <p className="text-sm text-red-600 mb-4">{authError}</p>
          )}

          <button
            type="submit"
            className="w-full bg-blue-600 hover:bg-blue-700 text-white rounded-lg py-3 font-medium"
          >
            Aanmelden
          </button>

          <p className="text-xs text-slate-400 text-center mt-6">
            Privétoegang tot uw reply templates
          </p>
        </form>
      </div>
    );
  }

  function showMessage(text) {
  // Clear the previous timer
  if (messageTimer.current) {
    clearTimeout(messageTimer.current);
  }

  // Show the new message
  setMessage(text);

  // Hide it after 3 seconds
  messageTimer.current = setTimeout(() => {
    setMessage("");
    messageTimer.current = null;
  }, 8000);
}

  // Main template manager
  return (
  <div
  className="min-h-screen text-slate-800 bg-cover bg-center bg-no-repeat"
 
   style={{ backgroundImage: `url("${import.meta.env.BASE_URL}/images/bg.jpg")` }}
>
      <header className="bg-slate-300 border-b">
        <div className="max-w-7xl mx-auto px-5 md:px-8 py-5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div >
               <img
              src="images/logo.jpg"
              alt="VELO.BE"
              className="h-10 w-auto object-contain rounded-lg"
            />
            </div>
            <div>
              <h1 className="font-bold text-xl">Velo Reply Manager</h1>
              <p className="text-xs text-slate-500">
                Beheer uw vooraf gedefinieerde replies
              </p>
            </div>
          </div>

          <button
            onClick={handleLogout}
            className="flex items-center gap-2 text-sm text-slate-600 hover:text-red-600"
          >
            <LogOut size={18} />
            <span className="hidden sm:inline">Afmelden</span>
          </button>
        </div>
      </header>

      <main className="max-w-7xl mx-auto p-5 md:p-8 bg-red-100">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-7">
            <div className="flex items-center gap-2">
            <div className="bg-white text-red-700 p-2 rounded-lg">
              <Mail size={23} />
  
            </div>
            <div>
            <h2 className="text-2xl font-bold">Mijn templates</h2>
            <p className="text-sm text-slate-500 mt-1">
              Selecteer, kopieer en bewerk uw vooraf gedefinieerde replies.
            </p>
            </div>
          </div>

          <button
            onClick={openAddModal}
            className="bg-blue-600 hover:bg-blue-700 text-white rounded-lg px-4 py-3 flex items-center justify-center gap-2 text-sm font-medium"
          >
            <Plus size={18} />
            Template toevoegen
          </button>
        </div>

        {message && (
          <div className="mb-5 bg-green-50 text-green-700 border border-green-100 rounded-lg px-4 py-3 flex items-center justify-between gap-3 text-sm">
            <span>{message}</span>
            <button onClick={() => setMessage("")}>
              <X size={17} />
            </button>
          </div>
        )}

        <div className="relative mb-6">
          <Search
            className="absolute left-3 top-3 text-slate-400"
            size={19}
          />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Zoek templates..."
            className="w-full bg-white border rounded-xl pl-10 pr-4 py-3 outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        {loadingTemplates ? (
          <div className="flex justify-center py-16">
            <Loader2 className="animate-spin text-blue-600" size={30} />
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
            <section className="lg:col-span-2 bg-white border rounded-xl p-4">
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-semibold">Template lijst</h3>
                <span className="text-xs text-slate-400">
                  {filteredTemplates.length} templates
                </span>
              </div>

              <div className="space-y-3">
  {Object.entries(
    filteredTemplates.reduce((groups, template) => {
      const category = template.category || "Andere";

      if (!groups[category]) {
        groups[category] = [];
      }

      groups[category].push(template);
      return groups;
    }, {})
  ).map(([category, templates]) => (
    <div key={category} className="border rounded-lg overflow-hidden">

      {/* Category header */}
      <button
        onClick={() =>
          setExpandedCategory(
            expandedCategory === category? null : category 
          )
        }
        className={`w-full flex items-center justify-between p-3 transition ${
  
  templates.some((template) => template.id === selectedTemplate?.id)
    ? "bg-red-200 hover:bg-slate-100"
    : "bg-slate-50 hover:bg-slate-100"
}`}
       
      >
        <div className="flex items-center gap-3">
          <span className="font-semibold text-sm text-slate-700">
            {category}
          </span>

          <span className="text-xs bg-blue-100 text-blue-700 px-2 py-1 rounded-full">
            {templates.length}
          </span>
        </div>

        {expandedCategory === category ? (
          <ChevronDown size={18} color="red" />
          
        ) : (
          <ChevronRight size={18}  />
        )}
       
      </button>

      {/* Templates inside category */}
      {expandedCategory === category && (
        <div className="p-2 space-y-2 bg-white">
          {templates.map((template) => (
            <button
              key={template.id}
              onClick={() => setSelectedTemplate(template)}
              className={`w-full text-left border rounded-lg p-3 flex items-center gap-3 transition ${
                selectedTemplate?.id === template.id
                  ? "border-blue-500 bg-blue-50"
                  : "hover:border-slate-300"
              }`}
            >
              <div className="bg-blue-50 text-blue-600 p-2 rounded-lg">
                <FileText size={19} />
              </div>

              <div className="min-w-0 flex-1">
                <p className="font-medium text-sm truncate">
                  {template.title}
                </p>
              </div>

              {selectedTemplate?.id === template.id && (
                <Check className="text-blue-600" size={18} />
              )}
            
            </button>
          ))}
        </div>
      )}
    </div>
  ))}

  {filteredTemplates.length === 0 && (
    <p className="text-sm text-slate-500 text-center py-10">
      {search
        ? "Geen templates gevonden voor uw zoekopdracht."
        : "Geen templates beschikbaar. Klik op 'Template toevoegen' om een nieuwe template te maken."}
    </p>
  )}
</div>
            </section>

            <section className="lg:col-span-3 bg-white border rounded-xl p-5 md:p-6">
              {selectedTemplate ? (
                <>
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 mb-5">
                    <div>
                      <h3 className="font-semibold text-lg">
                        {selectedTemplate.title}
                      </h3>
                      <p className="text-xs text-slate-500 mt-1">
                        {selectedTemplate.category || "Andere"}
                      </p>
                    </div>

                    <div className="flex gap-2">
                      <button
                        onClick={() => openEditModal(selectedTemplate)}
                        className="border rounded-lg px-3 py-2 flex items-center gap-2 text-sm hover:bg-slate-50"
                      >
                        <Pencil size={16} />
                        Bewerken
                      </button>
                      <button
                        onClick={() => deleteTemplate(selectedTemplate)}
                        className="border border-red-200 text-red-600 rounded-lg px-3 py-2 hover:bg-red-50"
                        title="Template verwijderen"
                      >
                        <Trash2 size={17} />
                      </button>
                    </div>
                  </div>

                  <div className="bg-slate-50 border rounded-lg p-4 min-h-64">
                    <RichTextEditor
                      value={selectedTemplate.body}
                      onChange={() => {}}
                      editable={false}
                    />
                  </div>

                  <button
                    onClick={copyTemplate}
                    className="w-full mt-4 bg-blue-600 hover:bg-blue-700 text-white rounded-lg py-3 flex items-center justify-center gap-2 font-medium"
                  >
                    <Copy size={18} />
                    Template kopiëren
                  </button>
                </>
              ) : (
                <div className="min-h-72 flex flex-col items-center justify-center text-center">
                  <div className="bg-blue-50 text-blue-600 p-4 rounded-full mb-4">
                    <FileText size={30} />
                  </div>
                  <h3 className="font-semibold">
                    Selecteer een template
                  </h3>
                  <p className="text-sm text-slate-500 mt-2 max-w-xs">
                    Kies een template uit de lijst om hem te bekijken, te kopiëren of te bewerken.
                  </p>
                </div>
              )}
            </section>
          </div>
        )}
      </main>

      {/* Add / Edit modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <form
            onSubmit={saveTemplate}
            className="bg-white rounded-xl shadow-xl w-full max-w-2xl p-6 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between mb-6">
              <h3 className="font-bold text-lg">
                {editingId ? "Template bewerken" : "Template toevoegen"}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="text-slate-500 hover:text-slate-800"
              >
                <X size={21} />
              </button>
            </div>

            <label className="block text-sm font-medium mb-2">
              Template titel
            </label>
            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="bv. Registeratie bevestigen"
              className="w-full border rounded-lg px-3 py-3 mb-4 outline-none focus:ring-2 focus:ring-blue-500"
            />

            <label className="block text-sm font-medium mb-2">
              Categorie
            </label>
            <input
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              placeholder="e.g. Registration"
              className="w-full border rounded-lg px-3 py-3 mb-4 outline-none focus:ring-2 focus:ring-blue-500"
            />

            <label className="block text-sm font-medium mb-2">
              Template text
            </label>
            <div className="mb-5">
              <RichTextEditor value={body} onChange={setBody} />
            </div>

            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="border rounded-lg px-4 py-2 text-sm hover:bg-slate-100"
              >
                Annuleren
              </button>
              <button
                type="submit"
                disabled={saving}
                className="bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white rounded-lg px-5 py-2 text-sm flex items-center gap-2"
              >
                {saving && <Loader2 size={16} className="animate-spin" />}
                {editingId ? "Wijzigingen opslaan" : "Template aanmaken"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

export default App;
