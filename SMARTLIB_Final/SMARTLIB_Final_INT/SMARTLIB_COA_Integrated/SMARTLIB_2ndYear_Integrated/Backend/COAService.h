#ifndef COA_SERVICE_H
#define COA_SERVICE_H



#include <string>
#include "Library.h"

namespace COAService
{

    bool handles(const std::string& request);

    std::string handle(const std::string& request,
                       const Library& library);
}

#endif
