import { Edit3, Home, Star, Trash2 } from "lucide-react";
import type { Address } from "../../types";
import { Card } from "../ui/Card";

type AddressCardProps = {
  address: Address;
  onEdit?: () => void;
  onDelete?: () => void;
};

export function AddressCard({ address, onEdit, onDelete }: AddressCardProps) {
  return (
    <Card className="flex gap-4 p-4">
      <div className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-[#ffdcbd] text-coffee">
        <Home className="h-6 w-6" />
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <h3 className="font-display text-base font-bold text-coffee-dark">{address.label}</h3>
          {address.isDefault ? <Star className="h-4 w-4 fill-gold text-gold" aria-label="Default address" /> : null}
        </div>
        <p className="mt-2 font-body text-sm leading-6 text-muted">{address.address}</p>
      </div>
      <div className="flex gap-2">
        {onEdit ? (
          <button className="h-9 w-9 text-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold" onClick={onEdit} aria-label={`Edit ${address.label} address`}>
            <Edit3 className="h-4 w-4" />
          </button>
        ) : null}
        <button className="h-9 w-9 text-red-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold" onClick={onDelete} aria-label={`Delete ${address.label} address`}>
          <Trash2 className="h-4 w-4" />
        </button>
      </div>
    </Card>
  );
}
