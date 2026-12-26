# dsLib

The language of a school library that lends books to pupils. The interface is in Greek, so each term carries the word a librarian sees.

## The catalogue

**Title** (Τίτλος):
A catalogue record: one work in one edition, with its authors, categories and ISBN. Exists whether or not the library holds a copy of it.
_Avoid_: Book (say which you mean), item, record

**Copy** (Αντίτυπο):
One physical object on a shelf, belonging to one title.
_Avoid_: Item, volume, exemplar

**Class set**:
A title held in enough interchangeable copies for a whole class.
_Avoid_: Bulk, batch

**Category** (Κατηγορία):
A subject the library files titles under. A title can be in several, or none.
_Avoid_: Subject, tag, genre

**Author** (Συγγραφέας):
A person or body a title is credited to. Two spellings of one person are one author, and are merged.

**Shelf mark** (Θέση στο ράφι):
Where a copy stands, in whatever notation the library uses, such as Β2-05.
_Avoid_: Location, call number

**Barcode** (Barcode / αριθμός εισαγωγής):
The number on a copy's label. Unique when there is one, and there need not be.

## The state of a copy

**Condition** (Κατάσταση):
What is physically true of a copy: in order, in repair, lost, or withdrawn. Set by a librarian.
_Avoid_: Status, when it could be read as availability

**Available** (Διαθέσιμο):
On the shelf now: in order, and not out on loan. Always worked out, never recorded.
_Avoid_: In stock, free

**Held**:
Still belonging to the library, wherever it is. Every condition but withdrawn.

**Withdrawn** (Αποσυρμένο):
A copy the library no longer has, kept because its loans refer to it.
_Avoid_: Deleted, removed

**Archived** (Αρχειοθετημένος):
A title taken out of the public catalogue with its copies and history kept.
_Avoid_: Deleted, hidden

## Lending

**Borrower** (Αναγνώστης):
A pupil, or anyone else, the library lends to: a name and a class. Not an account; a borrower never signs in.
_Avoid_: User, student, member, patron. "Reader" is the literal Greek, and also means somebody browsing the catalogue, so keep it for neither in new writing

**Loan** (Δανεισμός):
One copy in one borrower's hands, from the day it left until the day it came back.
_Avoid_: Checkout, for the thing itself; that is the act of making one

**Open loan**:
A loan whose copy has not come back. A copy has one at most.

**Due date** (Προθεσμία):
The last day of a loan. A copy due on the 15th is late on the 16th and not before.

**Overdue** (Εκπρόθεσμος):
An open loan past its due date.

**Extension** (Παράταση):
A later due date on an open loan.
_Avoid_: Renewal

**Anonymise** (Ανωνυμοποίηση):
Replace a borrower's name and class for good and keep the loans, so the library's figures stay true. What is done when a parent asks for a child to be removed.
_Avoid_: Delete, which is offered only where there are no loans to keep

## People

**Visitor**:
Anyone looking at the public catalogue. Has no account, and nothing about them is kept.

**Librarian** (Βιβλιοθηκονόμος):
A signed-in member of staff, who manages the catalogue and lends.

**Administrator** (Διαχειριστής):
A librarian who also manages staff accounts and the library's own settings.
_Avoid_: Admin, for the person who runs the server; that is the **operator**

**Operator**:
Whoever installs dsLib and keeps the machine running. Usually not a librarian, and never needs an account.

**Claim**:
Finishing setup on a library with no accounts, which makes its first administrator and closes setup for good.
