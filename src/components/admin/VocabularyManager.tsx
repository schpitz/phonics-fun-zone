import { useState, useMemo, useRef } from "react";
import { vocabularyManager, getDefaultWords, UnifiedWord } from "@/data/vocabulary";
import { useWordImage, invalidateWordImage } from "@/hooks/useWordImage";
import { putImage, deleteImage, resizeToSquareBlob } from "@/lib/imageStore";
import { GameButton } from "@/components/ui/game-button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Plus, Edit2, Trash2, Search, Filter } from "lucide-react";
import { toast } from "sonner";

const MAX_PHOTO_BYTES = 10 * 1024 * 1024;
const defaultImageById = new Map(getDefaultWords().map(w => [w.id, w.image]));

// Staged photo change in the dialog, applied on Save
type PhotoChange = { type: "replace"; blob: Blob; previewUrl: string } | { type: "remove" } | { type: "restore" };

const WordThumb = ({ word }: { word: UnifiedWord }) => {
  const src = useWordImage(word);
  if (!src) return null;
  return <img src={src} alt="" className="w-8 h-8 rounded object-cover" />;
};

export const VocabularyManager = () => {
  const [words, setWords] = useState<UnifiedWord[]>(() => vocabularyManager.getAllWords());
  const [searchTerm, setSearchTerm] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [difficultyFilter, setDifficultyFilter] = useState<string>("all");
  
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingWord, setEditingWord] = useState<UnifiedWord | null>(null);
  const [photoChange, setPhotoChange] = useState<PhotoChange | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const currentPhoto = useWordImage(editingWord ?? undefined);
  
  // Form state
  const [formData, setFormData] = useState({
    english: "",
    hebrew: "",
    category: "",
    emoji: "",
    difficulty: 3 as 1 | 2 | 3 | 4 | 5,
    vowelType: "short" as "short" | "long" | "none",
    enabledForABC: true,
    enabledForWords: true,
    enabledForMatching: true,
    enabledForSorting: true,
    enabledForListening: true,
    enabledForSpelling: true,
  });

  const categories = useMemo(() => vocabularyManager.getCategories(), [words]);

  const filteredWords = useMemo(() => {
    return words.filter(word => {
      const matchesSearch = 
        word.english.toLowerCase().includes(searchTerm.toLowerCase()) ||
        word.hebrew.includes(searchTerm);
      const matchesCategory = categoryFilter === "all" || word.category === categoryFilter;
      const matchesDifficulty = difficultyFilter === "all" || word.difficulty === parseInt(difficultyFilter);
      return matchesSearch && matchesCategory && matchesDifficulty;
    });
  }, [words, searchTerm, categoryFilter, difficultyFilter]);

  const clearPhotoChange = () => {
    setPhotoChange(prev => {
      if (prev?.type === "replace") URL.revokeObjectURL(prev.previewUrl);
      return null;
    });
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const stagePhoto = (change: PhotoChange | null) => {
    setPhotoChange(prev => {
      if (prev?.type === "replace") URL.revokeObjectURL(prev.previewUrl);
      return change;
    });
  };

  const handlePhotoPicked = async (file: File | undefined) => {
    if (!file) return;
    if (file.size > MAX_PHOTO_BYTES) {
      toast.error("That photo is too big (max 10 MB)");
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }
    try {
      const blob = await resizeToSquareBlob(file, 256);
      stagePhoto({ type: "replace", blob, previewUrl: URL.createObjectURL(blob) });
    } catch (error) {
      console.error("Could not read photo:", error);
      toast.error("Could not use that file. Try a JPG or PNG photo.");
    }
  };

  const resetForm = () => {
    setFormData({
      english: "",
      hebrew: "",
      category: "",
      emoji: "",
      difficulty: 3,
      vowelType: "short",
      enabledForABC: true,
      enabledForWords: true,
      enabledForMatching: true,
      enabledForSorting: true,
      enabledForListening: true,
      enabledForSpelling: true,
    });
    setEditingWord(null);
    clearPhotoChange();
  };

  const openAddDialog = () => {
    resetForm();
    setIsDialogOpen(true);
  };

  const openEditDialog = (word: UnifiedWord) => {
    clearPhotoChange();
    setEditingWord(word);
    setFormData({
      english: word.english,
      hebrew: word.hebrew,
      category: word.category,
      emoji: word.emoji,
      difficulty: word.difficulty,
      vowelType: word.vowelType,
      enabledForABC: word.enabledForABC,
      enabledForWords: word.enabledForWords,
      enabledForMatching: word.enabledForMatching,
      enabledForSorting: word.enabledForSorting,
      enabledForListening: word.enabledForListening ?? true,
      enabledForSpelling: word.enabledForSpelling,
    });
    setIsDialogOpen(true);
  };

  const handleSave = async () => {
    if (!formData.english.trim() || !formData.hebrew.trim()) {
      toast.error("English and Hebrew are required");
      return;
    }

    try {
      let id: string;
      if (editingWord) {
        id = editingWord.id;
        vocabularyManager.updateWord(id, formData);
      } else {
        id = vocabularyManager.addWord(formData).id;
      }

      if (photoChange?.type === "replace") {
        await putImage(id, photoChange.blob);
        invalidateWordImage(id);
        vocabularyManager.updateWord(id, { image: `idb:${id}` });
      } else if (photoChange?.type === "remove") {
        vocabularyManager.updateWord(id, { image: "" });
        await deleteImage(id).catch(() => undefined);
        invalidateWordImage(id);
      } else if (photoChange?.type === "restore") {
        vocabularyManager.restoreDefaultImage(id);
        await deleteImage(id).catch(() => undefined);
        invalidateWordImage(id);
      }
      toast.success(editingWord ? "Word updated successfully" : "Word added successfully");
    } catch (error) {
      console.error("Could not save photo:", error);
      toast.error("The word was saved, but the photo could not be saved on this device");
    }

    setWords(vocabularyManager.getAllWords());
    setIsDialogOpen(false);
    resetForm();
  };

  const handleDelete = (id: string) => {
    vocabularyManager.deleteWord(id);
    deleteImage(id).then(() => invalidateWordImage(id)).catch(() => undefined);
    setWords(vocabularyManager.getAllWords());
    toast.success("Word deleted successfully");
  };

  const getDifficultyLabel = (difficulty: number) => {
    const labels: Record<number, string> = {
      1: "Easy",
      2: "Medium", 
      3: "Hard",
      4: "Expert",
      5: "Master",
    };
    return labels[difficulty] || "Unknown";
  };

  const getDifficultyColor = (difficulty: number) => {
    const colors: Record<number, string> = {
      1: "bg-green-100 text-green-800",
      2: "bg-blue-100 text-blue-800",
      3: "bg-yellow-100 text-yellow-800",
      4: "bg-orange-100 text-orange-800",
      5: "bg-red-100 text-red-800",
    };
    return colors[difficulty] || "";
  };

  // Photo shown in the dialog: the staged change if any, else the word's current photo
  const defaultPhoto = editingWord ? defaultImageById.get(editingWord.id) : undefined;
  const shownPhoto =
    photoChange?.type === "replace" ? photoChange.previewUrl
    : photoChange?.type === "remove" ? undefined
    : photoChange?.type === "restore" ? defaultPhoto
    : currentPhoto;
  const canRestorePhoto = !!defaultPhoto && (photoChange ? photoChange.type !== "restore" : editingWord?.image !== defaultPhoto);

  return (
    <div className="space-y-4">
      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-7 gap-3">
        <div className="bg-card rounded-lg border p-3 text-center">
          <div className="text-2xl font-bold text-primary">{words.length}</div>
          <div className="text-xs text-muted-foreground">Total Words</div>
        </div>
        <div className="bg-card rounded-lg border p-3 text-center">
          <div className="text-2xl font-bold text-green-600">{categories.length}</div>
          <div className="text-xs text-muted-foreground">Categories</div>
        </div>
        <div className="bg-card rounded-lg border p-3 text-center">
          <div className="text-2xl font-bold text-blue-600">
            {words.filter(w => w.enabledForSpelling).length}
          </div>
          <div className="text-xs text-muted-foreground">For Spelling</div>
        </div>
        <div className="bg-card rounded-lg border p-3 text-center">
          <div className="text-2xl font-bold text-purple-600">
            {words.filter(w => w.enabledForMatching).length}
          </div>
          <div className="text-xs text-muted-foreground">For Matching</div>
        </div>
        <div className="bg-card rounded-lg border p-3 text-center">
          <div className="text-2xl font-bold text-amber-600">
            {words.filter(w => w.enabledForSorting).length}
          </div>
          <div className="text-xs text-muted-foreground">For Sorting</div>
        </div>
        <div className="bg-card rounded-lg border p-3 text-center">
          <div className="text-2xl font-bold text-primary">
            {words.filter(w => w.enabledForListening).length}
          </div>
          <div className="text-xs text-muted-foreground">For Listening</div>
        </div>
      </div>

      {/* Filters and Add Button */}
      <div className="flex flex-col md:flex-row gap-3">
        <div className="flex-1 relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="Search words..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-10"
          />
        </div>
        <Select value={categoryFilter} onValueChange={setCategoryFilter}>
          <SelectTrigger className="w-full md:w-40">
            <Filter className="w-4 h-4 mr-2" />
            <SelectValue placeholder="Category" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Categories</SelectItem>
            {categories.map(cat => (
              <SelectItem key={cat} value={cat}>{cat}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={difficultyFilter} onValueChange={setDifficultyFilter}>
          <SelectTrigger className="w-full md:w-32">
            <SelectValue placeholder="Difficulty" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Levels</SelectItem>
            <SelectItem value="1">Easy</SelectItem>
            <SelectItem value="2">Medium</SelectItem>
            <SelectItem value="3">Hard</SelectItem>
            <SelectItem value="4">Expert</SelectItem>
            <SelectItem value="5">Master</SelectItem>
          </SelectContent>
        </Select>
        <GameButton variant="primary" onClick={openAddDialog}>
          <Plus className="w-4 h-4 mr-1" />
          Add Word
        </GameButton>
      </div>

      {/* Table */}
      <div className="bg-card rounded-lg border overflow-hidden">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-12">Emoji / Photo</TableHead>
                <TableHead>English</TableHead>
                <TableHead>Hebrew</TableHead>
                <TableHead>Category</TableHead>
                <TableHead>Difficulty</TableHead>
                <TableHead className="text-center">Screens</TableHead>
                <TableHead className="w-24">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredWords.slice(0, 100).map((word) => (
                <TableRow key={word.id}>
                  <TableCell className="text-xl">
                    <div className="flex items-center gap-1">
                      {word.emoji}
                      <WordThumb word={word} />
                    </div>
                  </TableCell>
                  <TableCell className="font-medium">{word.english}</TableCell>
                  <TableCell className="text-right" dir="rtl">{word.hebrew}</TableCell>
                  <TableCell>
                    <Badge variant="outline">{word.category}</Badge>
                  </TableCell>
                  <TableCell>
                    <Badge className={getDifficultyColor(word.difficulty)}>
                      {getDifficultyLabel(word.difficulty)}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <div className="flex justify-center gap-1 text-xs">
                      {word.enabledForABC && <Badge variant="outline" className="px-1">ABC</Badge>}
                      {word.enabledForWords && <Badge variant="outline" className="px-1">Words</Badge>}
                      {word.enabledForMatching && <Badge variant="outline" className="px-1">Match</Badge>}
                      {word.enabledForSorting && <Badge variant="outline" className="px-1">Sort</Badge>}
                      {word.enabledForListening && <Badge variant="outline" className="px-1">Listen</Badge>}
                      {word.enabledForSpelling && <Badge variant="outline" className="px-1">Spell</Badge>}
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="flex gap-1">
                      <GameButton
                        variant="ghost"
                        size="sm"
                        onClick={() => openEditDialog(word)}
                      >
                        <Edit2 className="w-4 h-4" />
                      </GameButton>
                      <GameButton
                        variant="ghost"
                        size="sm"
                        onClick={() => handleDelete(word.id)}
                        className="text-destructive hover:text-destructive"
                      >
                        <Trash2 className="w-4 h-4" />
                      </GameButton>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
        {filteredWords.length > 100 && (
          <div className="p-3 text-center text-sm text-muted-foreground border-t">
            Showing 100 of {filteredWords.length} words. Use filters to narrow down.
          </div>
        )}
        {filteredWords.length === 0 && (
          <div className="p-8 text-center text-muted-foreground">
            No words found matching your filters.
          </div>
        )}
      </div>

      {/* Add/Edit Dialog */}
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editingWord ? "Edit Word" : "Add New Word"}</DialogTitle>
            <DialogDescription>
              {editingWord ? "Update the word details below." : "Fill in the word details below."}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="english">English *</Label>
                <Input
                  id="english"
                  value={formData.english}
                  onChange={(e) => setFormData({ ...formData, english: e.target.value })}
                  placeholder="e.g. Cat"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="hebrew">Hebrew *</Label>
                <Input
                  id="hebrew"
                  value={formData.hebrew}
                  onChange={(e) => setFormData({ ...formData, hebrew: e.target.value })}
                  placeholder="e.g. חתול"
                  dir="rtl"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="category">Category</Label>
                <Input
                  id="category"
                  value={formData.category}
                  onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                  placeholder="e.g. Animals"
                  list="categories"
                />
                <datalist id="categories">
                  {categories.map(cat => (
                    <option key={cat} value={cat} />
                  ))}
                </datalist>
              </div>
              <div className="space-y-2">
                <Label htmlFor="emoji">Emoji</Label>
                <Input
                  id="emoji"
                  value={formData.emoji}
                  onChange={(e) => setFormData({ ...formData, emoji: e.target.value })}
                  placeholder="e.g. 🐱"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="difficulty">Difficulty</Label>
                <Select
                  value={formData.difficulty.toString()}
                  onValueChange={(v) => setFormData({ ...formData, difficulty: parseInt(v) as 1 | 2 | 3 | 4 | 5 })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="1">1 - Easy (2-3 letters)</SelectItem>
                    <SelectItem value="2">2 - Medium (4 letters)</SelectItem>
                    <SelectItem value="3">3 - Hard (4-5 letters)</SelectItem>
                    <SelectItem value="4">4 - Expert (5-6 letters)</SelectItem>
                    <SelectItem value="5">5 - Master (7+ letters)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="vowelType">Vowel Type</Label>
                <Select
                  value={formData.vowelType}
                  onValueChange={(v) => setFormData({ ...formData, vowelType: v as "short" | "long" | "none" })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="short">Short</SelectItem>
                    <SelectItem value="long">Long</SelectItem>
                    <SelectItem value="none">None</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-2">
              <Label>Photo</Label>
              <div className="flex items-center gap-3">
                <div className="w-24 h-24 rounded-lg border bg-muted flex items-center justify-center overflow-hidden text-sm text-muted-foreground">
                  {shownPhoto ? <img src={shownPhoto} alt="" className="w-full h-full object-cover" /> : "No photo"}
                </div>
                <div className="flex flex-col gap-2 items-start">
                  <input
                    ref={fileInputRef}
                    id="photo"
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => handlePhotoPicked(e.target.files?.[0])}
                  />
                  <GameButton variant="ghost" size="sm" onClick={() => fileInputRef.current?.click()}>
                    Replace photo
                  </GameButton>
                  {shownPhoto && (
                    <GameButton variant="ghost" size="sm" onClick={() => stagePhoto({ type: "remove" })}>
                      Remove photo
                    </GameButton>
                  )}
                  {canRestorePhoto && (
                    <GameButton variant="ghost" size="sm" onClick={() => stagePhoto({ type: "restore" })}>
                      Restore default photo
                    </GameButton>
                  )}
                </div>
              </div>
              <p className="text-xs text-muted-foreground">Photos you upload are saved on this device only.</p>
            </div>

            <div className="space-y-3 pt-2">
              <Label>Enable for Screens:</Label>
              <div className="grid grid-cols-2 gap-3">
                <div className="flex items-center justify-between">
                  <Label htmlFor="abc" className="text-sm">ABC Screen</Label>
                  <Switch
                    id="abc"
                    checked={formData.enabledForABC}
                    onCheckedChange={(v) => setFormData({ ...formData, enabledForABC: v })}
                  />
                </div>
                <div className="flex items-center justify-between">
                  <Label htmlFor="words" className="text-sm">Words Screen</Label>
                  <Switch
                    id="words"
                    checked={formData.enabledForWords}
                    onCheckedChange={(v) => setFormData({ ...formData, enabledForWords: v })}
                  />
                </div>
                <div className="flex items-center justify-between">
                  <Label htmlFor="matching" className="text-sm">Match Game</Label>
                  <Switch
                    id="matching"
                    checked={formData.enabledForMatching}
                    onCheckedChange={(v) => setFormData({ ...formData, enabledForMatching: v })}
                  />
                </div>
                <div className="flex items-center justify-between">
                  <Label htmlFor="sorting" className="text-sm">Sort Game</Label>
                  <Switch
                    id="sorting"
                    checked={formData.enabledForSorting}
                    onCheckedChange={(v) => setFormData({ ...formData, enabledForSorting: v })}
                  />
                </div>
                <div className="flex items-center justify-between">
                  <Label htmlFor="listening" className="text-sm">Listen & Pick</Label>
                  <Switch
                    id="listening"
                    checked={formData.enabledForListening}
                    onCheckedChange={(v) => setFormData({ ...formData, enabledForListening: v })}
                  />
                </div>
                <div className="flex items-center justify-between">
                  <Label htmlFor="spelling" className="text-sm">Spell Game</Label>
                  <Switch
                    id="spelling"
                    checked={formData.enabledForSpelling}
                    onCheckedChange={(v) => setFormData({ ...formData, enabledForSpelling: v })}
                  />
                </div>
              </div>
            </div>
          </div>

          <DialogFooter>
            <GameButton variant="ghost" onClick={() => setIsDialogOpen(false)}>
              Cancel
            </GameButton>
            <GameButton variant="primary" onClick={handleSave}>
              {editingWord ? "Update" : "Add"} Word
            </GameButton>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};
