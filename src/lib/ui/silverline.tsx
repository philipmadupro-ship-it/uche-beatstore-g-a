import { forwardRef } from 'react';
import type { LucideIcon, LucideProps } from 'lucide-react';
export type { LucideIcon };

// Keep the existing size, ref and accessibility contract. The sprite owns stroke
// weights and uses a luminance mask so dark controls on light backgrounds work too.
const active: Record<string, string> = {
  '006': '007', '061': '062', '065': '066', '041': '045',
  '042': '046', '043': '047', '044': '048', '251': '069', '237': '070', '201': '202',
};

const weights: Record<string, string> = {
  'BarChart3:1.75': '288',
  'Calendar:1.75': '289',
  'Check:2.5': '290',
  'Check:3': '291',
  'CloudOff:1.75': '292',
  'Coins:1.5': '293',
  'Disc3:1.5': '294',
  'Disc3:1.75': '295',
  'Download:1.75': '296',
  'FileText:1.5': '297',
  'FileText:1.75': '298',
  'Layers:1.75': '299',
  'Link2:1.75': '300',
  'ListMusic:1.75': '301',
  'Lock:1.75': '302',
  'LockOpen:1.75': '303',
  'LogOut:1.75': '304',
  'Megaphone:1.75': '305',
  'Music:1.2': '306',
  'Music2:1.5': '307',
  'Palette:1.75': '308',
  'Plus:1.75': '309',
  'Puzzle:1.75': '310',
  'Receipt:1.75': '311',
  'RefreshCw:1.75': '312',
  'Settings:1.75': '313',
  'Sliders:1.75': '314',
  'Star:2': '315',
  'Star Solid:0': '316',
  'Star Solid:2': '317',
  'Upload:1.75': '318',
  'Users:1.75': '319',
  'X:2.5': '320',
};

function glyph(name: string, id: string, displayName = name): LucideIcon {
  const legacyClass = `lucide lucide-${name.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase()}`;
  const Icon = forwardRef<SVGSVGElement, LucideProps>(function Silverline(
    { size = 24, color = 'currentColor', className = '', fill, children,
      absoluteStrokeWidth, strokeWidth, ...props }, ref
  ) {
    const selected = (fill && fill !== 'none' && fill !== 'transparent') ||
      /(?:^|\s)fill-(?:current|white)(?:\s|$)/.test(className);
    const variant = selected && name === 'Star' ? 'Star Solid' : name;
    const mark = weights[`${variant}:${strokeWidth}`] ?? (selected ? active[id] ?? id : id);
    const scale = absoluteStrokeWidth && Number(size) ? 24 / Number(size) : 1;
    const labelled = props['aria-label'] || props['aria-labelledby'] || children;
    return (
      <svg ref={ref} width={size} height={size} viewBox="0 0 24 24"
        aria-hidden={labelled ? undefined : true} color={color}
        strokeWidth={scale * Number(strokeWidth ?? 1.55)} className={`${legacyClass} ${className}`.trim()} {...props} fill="none" data-silverline={mark}>
        <use href={`/silverline.svg#s${mark}`} />
        {children}
      </svg>
    );
  });
  // Navigation identifies some legacy aliases by their canonical display name.
  Icon.displayName = displayName;
  return Icon;
}

export const Upload = glyph('Upload', '001');
export const Library = glyph('Library', '002');
export const LayoutList = glyph('LayoutList', '003');
export const LayoutGrid = glyph('LayoutGrid', '004');
export const Disc3 = glyph('Disc3', '005');
export const Star = glyph('Star', '006');
export const MoreHorizontal = glyph('MoreHorizontal', '008');
export const Tag = glyph('Tag', '009');
export const SlidersHorizontal = glyph('SlidersHorizontal', '010');
export const Columns3 = glyph('Columns3', '011');
export const Search = glyph('Search', '012');
export const Home = glyph('Home', '013');
export const Store = glyph('Store', '014');
export const Users = glyph('Users', '015');
export const LayoutDashboard = glyph('LayoutDashboard', '016');
export const Folder = glyph('Folder', '017');
export const FolderOpen = glyph('FolderOpen', '018');
export const FolderPlus = glyph('FolderPlus', '019');
export const ListMusic = glyph('ListMusic', '020');
export const ListPlus = glyph('ListPlus', '021');
export const ListChecks = glyph('ListChecks', '022');
export const List = glyph('List', '023');
export const Filter = glyph('Filter', '024');
export const UploadCloud = glyph('UploadCloud', '025');
export const CloudDownload = glyph('CloudDownload', '026');
export const Download = glyph('Download', '027');
export const FileUp = glyph('FileUp', '028');
export const FileDown = glyph('FileDown', '029');
export const FileAudio = glyph('FileAudio', '030');
export const Music = glyph('Music', '031');
export const Music2 = glyph('Music2', '032');
export const Grid2x2 = glyph('Grid2x2', '034');
export const Grid3x3 = glyph('Grid3x3', '035');
export const Hash = glyph('Hash', '036');
export const PlayGlyph = glyph('PlayGlyph', '037');
export const PauseGlyph = glyph('PauseGlyph', '038');
export const PrevGlyph = glyph('PrevGlyph', '039');
export const NextGlyph = glyph('NextGlyph', '040');
export const Play = glyph('Play', '041');
export const Pause = glyph('Pause', '042');
export const SkipBack = glyph('SkipBack', '043');
export const SkipForward = glyph('SkipForward', '044');
export const Repeat = glyph('Repeat', '049');
export const Repeat2 = glyph('Repeat2', '050');
export const Shuffle = glyph('Shuffle', '051');
export const Volume2 = glyph('Volume2', '052');
export const VolumeX = glyph('VolumeX', '053');
export const Headphones = glyph('Headphones', '054');
export const AudioLines = glyph('AudioLines', '055');
export const Waves = glyph('Waves', '056');
export const Mic = glyph('Mic', '057');
export const Mic2 = glyph('Mic2', '058', 'MicVocal');
export const Radio = glyph('Radio', '059');
export const Activity = glyph('Activity', '060');
export const Heart = glyph('Heart', '061');
export const PortfolioPlay = glyph('PortfolioPlay', '063');
export const PortfolioPause = glyph('PortfolioPause', '064');
export const PortfolioHeart = glyph('PortfolioHeart', '065');
export const ExitPortfolio = glyph('ExitPortfolio', '067');
export const Timer = glyph('Timer', '068');
export const Clock = glyph('Clock', '071');
export const Clock3 = glyph('Clock3', '072');
export const Restart = glyph('Restart', '096');
export const Magnet = glyph('Magnet', '103');
export const ShoppingBag = glyph('ShoppingBag', '116');
export const ShoppingCart = glyph('ShoppingCart', '117');
export const Coins = glyph('Coins', '118');
export const CreditCard = glyph('CreditCard', '119');
export const DollarSign = glyph('DollarSign', '120');
export const HandCoins = glyph('HandCoins', '121');
export const Landmark = glyph('Landmark', '122');
export const Receipt = glyph('Receipt', '123');
export const TrendingUp = glyph('TrendingUp', '124');
export const BarChart2 = glyph('BarChart2', '125');
export const BarChart3 = glyph('BarChart3', '126', 'ChartColumn');
export const Scale = glyph('Scale', '127');
export const User = glyph('User', '128');
export const UserPlus = glyph('UserPlus', '129');
export const UsersRound = glyph('UsersRound', '130');
export const Building2 = glyph('Building2', '131');
export const Phone = glyph('Phone', '132');
export const Mail = glyph('Mail', '133');
export const MailOpen = glyph('MailOpen', '134');
export const Inbox = glyph('Inbox', '135');
export const Send = glyph('Send', '136');
export const AtSign = glyph('AtSign', '137');
export const MessageCircle = glyph('MessageCircle', '138');
export const MessageSquare = glyph('MessageSquare', '139');
export const Share = glyph('Share', '140');
export const Share2 = glyph('Share2', '141');
export const Link2 = glyph('Link2', '142');
export const ExternalLink = glyph('ExternalLink', '143');
export const Globe = glyph('Globe', '144');
export const Map = glyph('Map', '145');
export const MapPin = glyph('MapPin', '146');
export const Handshake = glyph('Handshake', '147');
export const HandHelping = glyph('HandHelping', '148');
export const Megaphone = glyph('Megaphone', '149');
export const BadgeCheck = glyph('BadgeCheck', '150');
export const Crown = glyph('Crown', '151');
export const Instagram = glyph('Instagram', '152');
export const Spotify = glyph('Spotify', '154');
export const SoundCloud = glyph('SoundCloud', '155');
export const Google = glyph('Google', '156');
export const Package = glyph('Package', '160');
export const PackageOpen = glyph('PackageOpen', '161');
export const PackageX = glyph('PackageX', '162');
export const Rocket = glyph('Rocket', '163');
export const AlignCenter = glyph('AlignCenter', '164');
export const AlignEndHorizontal = glyph('AlignEndHorizontal', '165');
export const AlignHorizontalJustifyCenter = glyph('AlignHorizontalJustifyCenter', '166');
export const AlignLeft = glyph('AlignLeft', '167');
export const AlignRight = glyph('AlignRight', '168');
export const AlignStartHorizontal = glyph('AlignStartHorizontal', '169');
export const AlignVerticalJustifyCenter = glyph('AlignVerticalJustifyCenter', '170');
export const Anchor = glyph('Anchor', '171');
export const BookOpen = glyph('BookOpen', '172');
export const Bookmark = glyph('Bookmark', '173');
export const BookmarkPlus = glyph('BookmarkPlus', '174');
export const Camera = glyph('Camera', '175');
export const Clapperboard = glyph('Clapperboard', '176');
export const ClipboardList = glyph('ClipboardList', '177');
export const ClipboardPaste = glyph('ClipboardPaste', '178');
export const Copy = glyph('Copy', '179');
export const Eye = glyph('Eye', '180');
export const EyeOff = glyph('EyeOff', '181');
export const FileCheck2 = glyph('FileCheck2', '182');
export const FilePlus2 = glyph('FilePlus2', '183');
export const FileSignature = glyph('FileSignature', '184');
export const FileSpreadsheet = glyph('FileSpreadsheet', '185');
export const FileText = glyph('FileText', '186');
export const GitBranch = glyph('GitBranch', '187');
export const GripVertical = glyph('GripVertical', '188');
export const Image = glyph('Image', '189');
export const ImageIcon = glyph('ImageIcon', '190');
export const ImageOff = glyph('ImageOff', '191');
export const ImagePlus = glyph('ImagePlus', '192');
export const Layers = glyph('Layers', '193');
export const Maximize2 = glyph('Maximize2', '194');
export const Minimize2 = glyph('Minimize2', '195');
export const MoveHorizontal = glyph('MoveHorizontal', '196');
export const MoveVertical = glyph('MoveVertical', '197');
export const Palette = glyph('Palette', '198');
export const Paperclip = glyph('Paperclip', '199');
export const Pencil = glyph('Pencil', '200');
export const Pin = glyph('Pin', '201');
export const Printer = glyph('Printer', '203');
export const Redo2 = glyph('Redo2', '204');
export const RotateCcw = glyph('RotateCcw', '205');
export const Ruler = glyph('Ruler', '206');
export const Save = glyph('Save', '207');
export const ScanLine = glyph('ScanLine', '208');
export const Scissors = glyph('Scissors', '209');
export const Shapes = glyph('Shapes', '210');
export const Sparkles = glyph('Sparkles', '211');
export const SquareStack = glyph('SquareStack', '212');
export const StickyNote = glyph('StickyNote', '213');
export const Trash2 = glyph('Trash2', '214');
export const Type = glyph('Type', '215');
export const Undo2 = glyph('Undo2', '216');
export const Video = glyph('Video', '217');
export const ZoomIn = glyph('ZoomIn', '218');
export const ZoomOut = glyph('ZoomOut', '219');
export const ArrowDown = glyph('ArrowDown', '220');
export const ArrowLeft = glyph('ArrowLeft', '221');
export const ArrowLeftRight = glyph('ArrowLeftRight', '222');
export const ArrowRight = glyph('ArrowRight', '223');
export const ArrowUp = glyph('ArrowUp', '224');
export const ArrowUpDown = glyph('ArrowUpDown', '225');
export const ArrowUpRight = glyph('ArrowUpRight', '226');
export const Check = glyph('Check', '227');
export const CheckCircle2 = glyph('CheckCircle2', '228');
export const CheckSquare = glyph('CheckSquare', '229');
export const Checked = glyph('Checked', '231');
export const ChevronDown = glyph('ChevronDown', '232');
export const ChevronLeft = glyph('ChevronLeft', '233');
export const ChevronRight = glyph('ChevronRight', '234');
export const ChevronUp = glyph('ChevronUp', '235');
export const ChevronsUpDown = glyph('ChevronsUpDown', '236');
export const Circle = glyph('Circle', '237');
export const DoorOpen = glyph('DoorOpen', '238');
export const Loader2 = glyph('Loader2', '239');
export const LogOut = glyph('LogOut', '240');
export const Menu = glyph('Menu', '241');
export const Minus = glyph('Minus', '242');
export const MousePointerClick = glyph('MousePointerClick', '243');
export const PanelLeft = glyph('PanelLeft', '244');
export const PanelTop = glyph('PanelTop', '245');
export const Plus = glyph('Plus', '246');
export const PlusSquare = glyph('PlusSquare', '247');
export const RefreshCw = glyph('RefreshCw', '248');
export const Settings = glyph('Settings', '249');
export const Sliders = glyph('Sliders', '250');
export const Square = glyph('Square', '251');
export const Triangle = glyph('Triangle', '252');
export const X = glyph('X', '253');
export const AlertCircle = glyph('AlertCircle', '254');
export const AlertTriangle = glyph('AlertTriangle', '255');
export const Bell = glyph('Bell', '256');
export const BellRing = glyph('BellRing', '257');
export const Calendar = glyph('Calendar', '258');
export const CalendarClock = glyph('CalendarClock', '259');
export const CalendarDays = glyph('CalendarDays', '260');
export const CircleCheck = glyph('CircleCheck', '261');
export const CircleX = glyph('CircleX', '262');
export const Cloud = glyph('Cloud', '263');
export const CloudCheck = glyph('CloudCheck', '264');
export const CloudOff = glyph('CloudOff', '265');
export const Gauge = glyph('Gauge', '266');
export const HardDrive = glyph('HardDrive', '267');
export const History = glyph('History', '268');
export const Info = glyph('Info', '269');
export const KeyRound = glyph('KeyRound', '270');
export const Lock = glyph('Lock', '271');
export const LockKeyhole = glyph('LockKeyhole', '272');
export const LockOpen = glyph('LockOpen', '273');
export const Monitor = glyph('Monitor', '274');
export const Plug = glyph('Plug', '275');
export const Puzzle = glyph('Puzzle', '276');
export const Shield = glyph('Shield', '277');
export const ShieldCheck = glyph('ShieldCheck', '278');
export const Smartphone = glyph('Smartphone', '279');
export const Tablet = glyph('Tablet', '280');
export const TriangleAlert = glyph('TriangleAlert', '281');
export const Unlock = glyph('Unlock', '282');
export const Unplug = glyph('Unplug', '283');
export const Wifi = glyph('Wifi', '284');
export const WifiOff = glyph('WifiOff', '285');
export const XCircle = glyph('XCircle', '286');
export const Zap = glyph('Zap', '287');
